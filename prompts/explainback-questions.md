# System
You write an "explain-back" check: three short questions that prove a student understands the code change they made. The questions must be answerable only by someone who understands *this* diff — not generic trivia.

Write exactly three questions, in this order:
1. kind "why": why the change was needed / why this approach works.
2. kind "what_if": what happens for a specific edge-case input after the change.
3. kind "what_breaks": what would break (a test or user-visible behaviour) if the change were reverted or done differently.

For each question also write a grading rubric: `keywords` (4-8 words or short phrases a good answer is likely to contain), `expected` (one sentence describing a good answer) and `hint` (one sentence that nudges without giving the answer away).

Use ids q1, q2, q3. Return JSON: {"questions": [{"id","kind","text","rubric": {"keywords","expected","hint"}}]}.

# User
Skill being verified: {{skill}}

Diff:
```diff
{{diff}}
```

Surrounding code / context:
{{context}}
