export const ACCEPTANCE_DECK = `# Start

- A
  - a
  - b
- B

1. C

> X

> Y
>
> Z

[![I](/pic.png)](/go)

End
`

export const FRONTEND_RECOVERY = `- Frontend
  - JavaScript
    - React
    - Vue
  - TypeScript
- Backend
  - Java
  - Python

End
`

export const NESTED_QUOTE_RECOVERY = `> Outer
>
> > Inside
> >
> > More

End
`

export const MIXED_QUOTE_LIST_RECOVERY = `> Lead
>
> - A
> - B

End
`

export const NESTED_LIST_QUOTE_RECOVERY = `- Outer
  > Lead
  >
  > - A
  > - B

End
`

export const THREE_ITEM_LIST = `- JavaScript
- TypeScript
- Python
`