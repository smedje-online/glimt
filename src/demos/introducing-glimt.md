# Introducing Glimt

*Present freely.*

A Markdown presentation tool that opens on the teacher’s side of the desk.

---

## It started with Markdown

I teach software development.

My examples already lived in Git. I wanted to keep the explanations right next to the code.

---

## Then I discovered Marp

With Marp, I could turn Markdown into slides without leaving my editor.

That took care of writing the presentation.

---

## Then the students walked in

I still had a minute to check the opening slide, skip yesterday’s exercise and get my bearings.

What should the students see while I do that?

---

# A matter of perspective

In the workflow I used, the audience view opened first.

That was where I found the controls to open my own view.

It worked. It just felt backwards to me.

---

## Presenter first. Audience when ready.

In Glimt, I start in **Presenter View**.

I can see the current slide, check what comes next and open the overview before I put anything on the projector.

---

## Keyboard shortcuts are great

Especially when you remember them.

I wanted controls I could see and shortcuts I could look up.

---

## How difficult could it possibly be?

The plan was simple.

Build a presenter tool on top of Marp and let Marp handle the rendering.

---

# Separation of concerns

There was one small complication.

I’m a software developer by trade.

And I have opinions about where configuration belongs.

---

## Content as Code

When an example changes, I want to review the change alongside the lesson.

When the projector changes, I want to leave the lesson alone.

---

## What if the content knew nothing about Glimt?

```markdown
## The missing page

A student follows a link to yesterday’s exercise.

The server replies **404 Not Found**.

Did the request reach a server?
```

---

## The missing page

A student follows a link to yesterday’s exercise.

The server replies **404 Not Found**.

Did the request reach a server?

---

### The clue is in the reply

**Yes.** A server sent back an HTTP response.

Now compare that with a connection that times out.

What can we conclude this time?

---

## One example, several uses

I can put that question in a handout, a course chapter or a slide.

The Markdown still makes sense when I open it in a text editor.

That’s why Glimt grew into an independent presentation engine.

---

# So what does Glimt look like?

Actually, you’ve been looking at it for the past few minutes.

---

## Let’s go back to that question

Was it the missing page or the timeout you wanted to discuss?

I can open **Slide Overview** and go straight to either example while you keep seeing this slide.

---

## Same lesson, different group

Yesterday’s group needed the explanation.

Today’s group already worked it out.

I can hide the answer slide for this session and leave the source file untouched.

---

## What happens if I hide this slide?

The audience screen goes black.

I keep my place and can bring the slide back when we’re ready.

---

# Present freely.

You’ve prepared a route through the material.

Somebody in the room has a better question.

**Take the detour.**
