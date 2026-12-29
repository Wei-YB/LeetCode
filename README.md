# LeetCode

Practising LeetCode in Go, C++ and C#. Signatures, example inputs and expected outputs come from LeetCode, so only the function body is left to write.

## Start a problem

Use the problem number. A slug or the full URL works too:

```powershell
node new.mjs 1 go cpp cs
```

The default language is `go`. Existing files are never overwritten, so other languages can be added later. This creates:

| File | Content |
|---|---|
| `problems/0001.md` | The problem statement, opened as a rendered page in VS Code. Local only, not in git |
| `go/p0001_two_sum/solution.go` | Empty signature, with the test in the same folder |
| `cpp/p0001_two_sum.cpp` | Empty signature, with the test at the end of the file |
| `csharp/P0001_two_sum.cs` | Empty signature, with the test at the end of the file |
| `cases/0001.json` | Cases shared by all three languages; see [cases/README.md](cases/README.md) |
| `notes/0001.md` | Notes and the date to redo the problem |

Premium problems cannot be fetched. Problems with a special judge, such as Linked List Cycle, get a signature but need a hand-written test.

## Several solutions to one problem

`--another` adds one more empty signature and leaves the existing solutions alone:

```powershell
node new.mjs 1 cpp --another
```

The new file name ends in `__2`, `__3` and so on, for example `cpp/p0001_two_sum__2.cpp`. All solutions share the same cases, and each one is run, debugged and submitted on its own. This is also handy for redoing an old problem from scratch.

## Run and debug

| | Run | Debug with breakpoints |
|---|---|---|
| Go | `run test` above the test function | `debug test`, or choose "Go: current folder" and press F5 |
| C++ | Testing panel | Open the solution, choose "C++: current file" and press F5 |
| C# | Testing panel | Right-click a case in the Testing panel and choose Debug |

From the command line:

```powershell
go test ./go/p0001_two_sum
```

```powershell
dotnet test csharp --filter FullyQualifiedName~P0001
```

```powershell
cd cpp; cmake --preset default; cmake --build --preset default; ctest --preset default -R p0001
```

## Submit to LeetCode

Open the solution, press `Ctrl+Shift+P`, choose **Tasks: Run Task**, then **LeetCode: submit current file**. It runs the local tests, copies the code to submit and opens the problem page. There, choose the language, press `Ctrl+A` and `Ctrl+V`, then Submit.

From the command line:

```powershell
node submit.mjs go/p0001_two_sum/solution.go
```

Tests that run longer than 30 seconds are stopped. Add `--force` to submit even though the local tests fail. The script never logs in to LeetCode or touches your account.

## Add your own cases

Add an `input` to `cases/NNNN.json` without an `expected`. Run the task **LeetCode: copy cases without expected**, paste the input into LeetCode's custom testcase and run it, then copy its Expected back into the file. The result of a real submission is what counts.

## Setup

- Go, the .NET 10 SDK and Node.
- MSYS2 in its default folder, `C:\msys64`, with the UCRT64 packages for gcc, gdb, cmake and ninja. `C:\msys64\ucrt64\bin` must be on `PATH`.
- The VS Code extensions that the editor recommends when the repo is opened.
