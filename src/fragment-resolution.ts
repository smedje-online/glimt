import type { Diagnostic } from './diagnostics'
import type { PublicSlide } from './document'
import type { FragmentAction, FragmentDefinition, FragmentSelectorInput } from './fragment-definition'
import type { ParsedFragmentSelector } from './fragment-selector'
import type { PublicTarget } from './public-structure'

export interface FragmentPlan {
    reference: string
    groups: readonly (readonly string[])[]
}

export interface FragmentResolution {
    plans: readonly FragmentPlan[]
    diagnostics: Diagnostic[]
    effectiveStepCount: number
}

interface FragmentGroup {
    targets: PublicTarget[]
}

interface TargetContribution {
    target: PublicTarget
    location?: Diagnostic['location']
    selector: string
}

function flattenTargets(targets: readonly PublicTarget[]): PublicTarget[] {
    return targets.flatMap(target => [target, ...flattenTargets(target.children)])
}

function expandSelector(
    roots: readonly PublicTarget[],
    selector: ParsedFragmentSelector
): PublicTarget[] {
    let parents: (PublicTarget | null)[] = [null]
    for (const segment of selector.segments) {
        const matches: PublicTarget[] = []
        for (const parent of parents) {
            const children = parent?.children ?? roots
            const siblings = children.filter(target => target.type === segment.type)
            if (segment.plural) {
                matches.push(...siblings)
            } else {
                const requested = segment.index ?? '1'
                let ordinal = 0
                for (const sibling of siblings) {
                    ordinal++
                    if (String(ordinal) === requested) {
                        matches.push(sibling)
                        break
                    }
                }
            }
        }
        parents = matches
    }
    return parents.filter((target): target is PublicTarget => target !== null)
}

function warning(
    code: string,
    message: string,
    definitionPath: string,
    location?: Diagnostic['location']
): Diagnostic {
    return { code, severity: 'warning', message, path: definitionPath, location }
}

function expandAction(
    selectors: readonly FragmentSelectorInput[],
    roots: readonly PublicTarget[],
    definitionPath: string,
    diagnostics: Diagnostic[]
): TargetContribution[] {
    const contributions: TargetContribution[] = []
    for (const input of selectors) {
        const matches = expandSelector(roots, input.selector)
        if (matches.length === 0) {
            diagnostics.push(warning(
                'MISSING_FRAGMENT_TARGET',
                `Selector '${input.selector.source}' matched no public targets.`,
                definitionPath,
                input.location
            ))
            continue
        }
        for (const target of matches) {
            contributions.push({ target, location: input.location, selector: input.selector.source })
        }
    }
    return contributions
}

function targetAddsIndependentContent(target: PublicTarget, scheduled: ReadonlySet<string>): boolean {
    if (target.contentBearing) return true
    const inspect = (children: readonly PublicTarget[], covered: boolean): boolean => {
        for (const child of children) {
            const childCovered = covered || scheduled.has(child.id)
            if (child.contentBearing && !childCovered) return true
            if (inspect(child.children, childCovered)) return true
        }
        return false
    }
    return inspect(target.children, false)
}

function removeRedundantAncestors(
    groups: FragmentGroup[],
    definitionPath: string,
    locations: ReadonlyMap<string, Diagnostic['location']>,
    diagnostics: Diagnostic[]
): FragmentGroup[] {
    const scheduled = new Set(groups.flatMap(group => group.targets.map(target => target.id)))
    for (const group of groups) {
        group.targets = group.targets.filter(target => {
            if (targetAddsIndependentContent(target, scheduled)) return true
            diagnostics.push(warning(
                'REDUNDANT_FRAGMENT_ANCESTOR',
                `The ${target.type} target adds no content beyond independently revealed descendants and was removed.`,
                definitionPath,
                locations.get(target.id)
            ))
            return false
        })
    }
    return groups.filter(group => group.targets.length > 0)
}

function ancestorChain(target: PublicTarget, targetsById: ReadonlyMap<string, PublicTarget>): PublicTarget[] {
    const chain: PublicTarget[] = []
    let current: PublicTarget | undefined = target
    while (current) {
        chain.push(current)
        current = current.parentId === null ? undefined : targetsById.get(current.parentId)
    }
    return chain
}

function isWithin(target: PublicTarget, root: PublicTarget, targetsById: ReadonlyMap<string, PublicTarget>): boolean {
    return ancestorChain(target, targetsById).some(ancestor => ancestor.id === root.id)
}

function recoveryRoot(
    descendant: PublicTarget,
    ancestor: PublicTarget,
    targetsById: ReadonlyMap<string, PublicTarget>
): PublicTarget {
    const ancestorIds = new Set(ancestorChain(ancestor, targetsById).map(target => target.id))
    const shared = ancestorChain(descendant, targetsById).filter(target => ancestorIds.has(target.id))
    return shared.find(target => target.type === 'list' || target.type === 'quote') ??
        shared[0]
}

function recoverRevealOrder(
    groups: FragmentGroup[],
    targetsById: ReadonlyMap<string, PublicTarget>,
    definitionPath: string,
    locations: ReadonlyMap<string, Diagnostic['location']>,
    diagnostics: Diagnostic[]
): FragmentGroup[] {
    const recovered = new Set<string>()
    let currentGroups = groups
    while (true) {
        const groupPositions = new Map<string, number>()
        currentGroups.forEach((group, index) => {
            for (const target of group.targets) groupPositions.set(target.id, index)
        })

        let conflict: { descendant: PublicTarget; ancestor: PublicTarget } | undefined
        for (let groupIndex = 0; groupIndex < currentGroups.length && !conflict; groupIndex++) {
            for (const descendant of currentGroups[groupIndex].targets) {
                const chain = ancestorChain(descendant, targetsById).slice(1)
                const laterAncestor = chain.find(ancestor => {
                    const position = groupPositions.get(ancestor.id)
                    return position !== undefined && position > groupIndex
                })
                if (laterAncestor) {
                    conflict = { descendant, ancestor: laterAncestor }
                    break
                }
            }
        }
        if (!conflict) return currentGroups

        const root = recoveryRoot(conflict.descendant, conflict.ancestor, targetsById)
        if (!recovered.has(root.id)) {
            diagnostics.push(warning(
                'FRAGMENT_ORDER_CONFLICT',
                `A ${conflict.descendant.type} target precedes its still-hidden ancestor; contributions inside the containing ${root.type} were recovered as a unit.`,
                definitionPath,
                locations.get(conflict.descendant.id)
            ))
            recovered.add(root.id)
        }
        currentGroups = currentGroups.map(group => ({
            targets: group.targets.filter(target => !isWithin(target, root, targetsById))
        })).filter(group => group.targets.length > 0)
    }
}

function resolveSlide(
    slide: PublicSlide,
    actions: readonly FragmentAction[],
    definitionPath: string,
    diagnostics: Diagnostic[]
): FragmentPlan {
    const roots = slide.blocks?.targets ?? []
    const targetsById = new Map(flattenTargets(roots).map(target => [target.id, target]))
    const groups: FragmentGroup[] = []
    const firstContributions = new Set<string>()
    const contributionLocations = new Map<string, Diagnostic['location']>()

    for (const action of actions) {
        const expanded = expandAction(action.selectors, roots, definitionPath, diagnostics)
        const unique: TargetContribution[] = []
        for (const contribution of expanded) {
            if (firstContributions.has(contribution.target.id)) {
                diagnostics.push(warning(
                    'REDUNDANT_FRAGMENT_TARGET',
                    `The target selected by '${contribution.selector}' was already contributed and was ignored.`,
                    definitionPath,
                    contribution.location
                ))
                continue
            }
            firstContributions.add(contribution.target.id)
            contributionLocations.set(contribution.target.id, contribution.location)
            unique.push(contribution)
        }

        if (action.mode === 'show') {
            if (unique.length > 0) groups.push({ targets: unique.map(contribution => contribution.target) })
        } else {
            for (const contribution of unique) groups.push({ targets: [contribution.target] })
        }
    }

    const meaningful = removeRedundantAncestors(groups, definitionPath, contributionLocations, diagnostics)
    const recovered = recoverRevealOrder(meaningful, targetsById, definitionPath, contributionLocations, diagnostics)
    return { reference: slide.reference, groups: recovered.map(group => group.targets.map(target => target.id)) }
}

export function resolveFragmentPlans(
    slides: readonly PublicSlide[],
    definition?: FragmentDefinition
): FragmentResolution {
    const diagnostics: Diagnostic[] = []
    const plans = slides.map(slide => resolveSlide(
        slide,
        definition?.actionsBySlide.get(slide.reference) ?? [],
        definition?.definitionPath ?? '',
        diagnostics
    ))
    return {
        plans,
        diagnostics,
        effectiveStepCount: plans.reduce((total, plan) => total + plan.groups.length, 0)
    }
}