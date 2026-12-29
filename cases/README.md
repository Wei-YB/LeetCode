# Case file format

Each problem has one `NNNN.json`, read by the runners of all three languages.

## Regular problems

```json
{
  "compare": "unordered",
  "cases": [
    { "name": "example 1", "input": [[2, 7, 11, 15], 9], "expected": [0, 1] }
  ]
}
```

- `input` lists the arguments in order. `expected` must come from LeetCode. While it is missing, the test fails and prints the input ready to paste into LeetCode's custom testcase.
- For problems that change their input and return nothing, `expected` is the first argument after the call.
- Linked lists are written as `[1, 2, 3]`, binary trees in level order as `[1, null, 2]`, and a `char` as a one-character string.
- Floating-point numbers are compared with a tolerance of 1e-5.

`compare` is optional:

| Value | Meaning |
|---|---|
| `exact` | Default: the values must be identical |
| `unordered` | The outermost list may be in any order (Two Sum, Permutations) |
| `unordered-deep` | Lists at every level may be in any order (Subsets, Group Anagrams) |

When several answers are valid and need their own judge ("return any valid answer"), write the assertions directly in that language's test.

## Design problems

The format matches LeetCode's input. The first operation is the constructor:

```json
{
  "cases": [
    {
      "name": "example 1",
      "ops": ["MaxStack", "push", "top"],
      "args": [[], [5], []],
      "expected": [null, null, 5]
    }
  ]
}
```

## What AI may do in this repo

This repo is for interview practice, so the problems are solved without AI.

- AI may maintain the runners and scripts, and add edge-case and large **inputs** that respect the problem's constraints, without an `expected`.
- AI may not write solutions or brute-force solutions, give approaches, hints or complexities, work out an `expected` itself, or change function bodies in solution files.
- AI reviews a finished solution only when explicitly asked.
