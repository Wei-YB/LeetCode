// Package lc runs solutions against the shared case files in /cases.
package lc

import (
	"bytes"
	"cmp"
	"encoding/json"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"reflect"
	"slices"
	"strings"
	"testing"
	"time"
)

// ListNode is LeetCode's singly linked list node.
// Use it in a solution with: type ListNode = lc.ListNode
type ListNode struct {
	Val  int
	Next *ListNode
}

// TreeNode is LeetCode's binary tree node.
// Use it in a solution with: type TreeNode = lc.TreeNode
type TreeNode struct {
	Val   int
	Left  *TreeNode
	Right *TreeNode
}

// maxNodes stops encoding when a buggy solution returns a cyclic list or tree.
const maxNodes = 200_000

var (
	listType = reflect.TypeOf((*ListNode)(nil))
	treeType = reflect.TypeOf((*TreeNode)(nil))
)

type caseFile struct {
	Compare string     `json:"compare"`
	Cases   []testCase `json:"cases"`
}

type testCase struct {
	Name     string          `json:"name"`
	Input    []any           `json:"input"`
	Ops      []string        `json:"ops"`
	Args     [][]any         `json:"args"`
	Expected json.RawMessage `json:"expected"`
}

// Run calls fn once per case in cases/<id>.json and checks the result.
// If fn returns nothing, its first argument is checked instead.
func Run(t *testing.T, id string, fn any) {
	t.Helper()
	f := load(t, id)
	fv := reflect.ValueOf(fn)
	ft := fv.Type()

	for _, c := range f.Cases {
		t.Run(c.Name, func(t *testing.T) {
			if len(c.Input) != ft.NumIn() {
				t.Fatalf("case has %d inputs, function takes %d", len(c.Input), ft.NumIn())
			}
			args := decodeArgs(t, c.Input, ft)

			start := time.Now()
			out := fv.Call(args)
			t.Logf("took %v", time.Since(start))

			got, typ := reflect.Value{}, reflect.Type(nil)
			if len(out) > 0 {
				got, typ = out[0], ft.Out(0)
			} else {
				got, typ = args[0], ft.In(0)
			}
			gotV := encode(got)
			if len(c.Expected) == 0 {
				lines := make([]string, len(c.Input))
				for i, v := range c.Input {
					lines[i] = toJSON(v)
				}
				pending(t, id, lines, gotV)
			}
			wantV := encode(decode(t, parse(t, c.Expected), typ))
			if !matches(gotV, wantV, f.Compare) {
				t.Errorf("\ninput: %s\n  got: %s\n want: %s", show(c.Input), show(gotV), show(wantV))
			}
		})
	}
}

// RunDesign replays the operation sequences in cases/<id>.json.
// ctor is LeetCode's Constructor function.
func RunDesign(t *testing.T, id string, ctor any) {
	t.Helper()
	f := load(t, id)
	cv := reflect.ValueOf(ctor)

	for _, c := range f.Cases {
		t.Run(c.Name, func(t *testing.T) {
			if len(c.Ops) == 0 || len(c.Args) != len(c.Ops) {
				t.Fatal("ops and args must have the same non-zero length")
			}
			var want []any
			if len(c.Expected) > 0 {
				want, _ = parse(t, c.Expected).([]any)
				if len(want) != len(c.Ops) {
					t.Fatal("expected must have one entry per op")
				}
			}
			if len(c.Args[0]) != cv.Type().NumIn() {
				t.Fatalf("constructor takes %d arguments, case has %d", cv.Type().NumIn(), len(c.Args[0]))
			}
			obj := cv.Call(decodeArgs(t, c.Args[0], cv.Type()))[0]
			if obj.Kind() != reflect.Pointer {
				p := reflect.New(obj.Type())
				p.Elem().Set(obj)
				obj = p
			}

			results := make([]any, len(c.Ops))
			for i := 1; i < len(c.Ops); i++ {
				op := c.Ops[i]
				m := obj.MethodByName(strings.ToUpper(op[:1]) + op[1:])
				if !m.IsValid() {
					t.Fatalf("step %d: no method for %q", i, op)
				}
				if len(c.Args[i]) != m.Type().NumIn() {
					t.Fatalf("step %d: %s takes %d arguments, case has %d", i, op, m.Type().NumIn(), len(c.Args[i]))
				}
				out := m.Call(decodeArgs(t, c.Args[i], m.Type()))
				if len(out) == 0 {
					continue
				}
				gotV := encode(out[0])
				results[i] = gotV
				if want == nil {
					continue
				}
				wantV := encode(decode(t, want[i], m.Type().Out(0)))
				if !matches(gotV, wantV, f.Compare) {
					t.Fatalf("step %d: %s(%s)\n  got: %s\n want: %s", i, op, show(c.Args[i]), show(gotV), show(wantV))
				}
			}
			if want == nil {
				pending(t, id, []string{toJSON(c.Ops), toJSON(c.Args)}, results)
			}
		})
	}
}

// pending fails a case whose expected value has not been copied from LeetCode yet.
func pending(t testing.TB, id string, lines []string, got any) {
	t.Helper()
	t.Fatalf("no expected value yet. Paste this into LeetCode's custom testcase,\nthen copy its Expected into cases/%s.json:\n\n%s\n\nyour output: %s",
		id, strings.Join(lines, "\n"), show(got))
}

func load(t testing.TB, id string) caseFile {
	t.Helper()
	dir, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	for {
		data, err := os.ReadFile(filepath.Join(dir, "cases", id+".json"))
		if err == nil {
			var f caseFile
			d := json.NewDecoder(bytes.NewReader(data))
			d.UseNumber()
			if err := d.Decode(&f); err != nil {
				t.Fatalf("cases/%s.json: %v", id, err)
			}
			if len(f.Cases) == 0 {
				t.Fatalf("cases/%s.json has no cases yet", id)
			}
			switch f.Compare {
			case "", "exact", "unordered", "unordered-deep":
			default:
				t.Fatalf("cases/%s.json: unknown compare %q", id, f.Compare)
			}
			return f
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			t.Fatalf("cases/%s.json not found", id)
		}
		dir = parent
	}
}

func parse(t testing.TB, raw json.RawMessage) any {
	t.Helper()
	var v any
	d := json.NewDecoder(bytes.NewReader(raw))
	d.UseNumber()
	if err := d.Decode(&v); err != nil {
		t.Fatal(err)
	}
	return v
}

func decodeArgs(t testing.TB, in []any, ft reflect.Type) []reflect.Value {
	t.Helper()
	args := make([]reflect.Value, len(in))
	for i, v := range in {
		args[i] = decode(t, v, ft.In(i))
	}
	return args
}

// decode turns a parsed JSON value into a Go value of type typ.
func decode(t testing.TB, v any, typ reflect.Type) reflect.Value {
	t.Helper()
	out := reflect.New(typ).Elem()
	ok := false

	switch typ {
	case listType:
		var items []any
		if items, ok = v.([]any); ok {
			dummy := &ListNode{}
			tail := dummy
			for _, x := range items {
				tail.Next = &ListNode{Val: int(decode(t, x, reflect.TypeOf(0)).Int())}
				tail = tail.Next
			}
			out.Set(reflect.ValueOf(dummy.Next))
		}
	case treeType:
		var items []any
		if items, ok = v.([]any); ok {
			out.Set(reflect.ValueOf(buildTree(t, items)))
		}
	default:
		switch typ.Kind() {
		case reflect.Slice:
			var items []any
			if items, ok = v.([]any); ok {
				out.Set(reflect.MakeSlice(typ, len(items), len(items)))
				for i, x := range items {
					out.Index(i).Set(decode(t, x, typ.Elem()))
				}
			}
		case reflect.Uint8: // LeetCode's char
			var s string
			if s, ok = v.(string); ok && len(s) == 1 {
				out.SetUint(uint64(s[0]))
			} else {
				ok = false
			}
		case reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64:
			if n, isNum := v.(json.Number); isNum {
				x, err := n.Int64()
				ok = err == nil
				out.SetInt(x)
			}
		case reflect.Uint, reflect.Uint16, reflect.Uint32, reflect.Uint64:
			if n, isNum := v.(json.Number); isNum {
				x, err := n.Int64()
				ok = err == nil && x >= 0
				out.SetUint(uint64(x))
			}
		case reflect.Float32, reflect.Float64:
			if n, isNum := v.(json.Number); isNum {
				x, err := n.Float64()
				ok = err == nil
				out.SetFloat(x)
			}
		case reflect.Bool:
			var b bool
			b, ok = v.(bool)
			out.SetBool(b)
		case reflect.String:
			var s string
			s, ok = v.(string)
			out.SetString(s)
		}
	}
	if !ok {
		t.Fatalf("cannot use %s as %v", show(v), typ)
	}
	return out
}

func buildTree(t testing.TB, items []any) *TreeNode {
	t.Helper()
	if len(items) == 0 || items[0] == nil {
		return nil
	}
	node := func(v any) *TreeNode {
		return &TreeNode{Val: int(decode(t, v, reflect.TypeOf(0)).Int())}
	}
	root := node(items[0])
	queue := []*TreeNode{root}
	for i := 1; i < len(items); {
		if len(queue) == 0 {
			t.Fatal("tree has values below a missing parent")
		}
		parent := queue[0]
		queue = queue[1:]
		if items[i] != nil {
			parent.Left = node(items[i])
			queue = append(queue, parent.Left)
		}
		i++
		if i < len(items) {
			if items[i] != nil {
				parent.Right = node(items[i])
				queue = append(queue, parent.Right)
			}
			i++
		}
	}
	return root
}

// encode turns a Go value into plain int64, float64, string, bool, nil and []any.
func encode(v reflect.Value) any {
	switch v.Type() {
	case listType:
		out := []any{}
		for n := v.Interface().(*ListNode); n != nil && len(out) < maxNodes; n = n.Next {
			out = append(out, int64(n.Val))
		}
		return out
	case treeType:
		out := []any{}
		queue := []*TreeNode{v.Interface().(*TreeNode)}
		for i := 0; i < len(queue) && i < maxNodes; i++ {
			n := queue[i]
			if n == nil {
				out = append(out, nil)
				continue
			}
			out = append(out, int64(n.Val))
			queue = append(queue, n.Left, n.Right)
		}
		for len(out) > 0 && out[len(out)-1] == nil {
			out = out[:len(out)-1]
		}
		return out
	}
	switch v.Kind() {
	case reflect.Slice:
		out := make([]any, v.Len())
		for i := range out {
			out[i] = encode(v.Index(i))
		}
		return out
	case reflect.Uint8:
		return string(rune(v.Uint()))
	case reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64:
		return v.Int()
	case reflect.Uint, reflect.Uint16, reflect.Uint32, reflect.Uint64:
		return int64(v.Uint())
	case reflect.Float32, reflect.Float64:
		return v.Float()
	case reflect.Bool:
		return v.Bool()
	case reflect.String:
		return v.String()
	}
	panic(fmt.Sprintf("lc: unsupported type %v", v.Type()))
}

// matches compares two encoded values the way the case file asks for.
func matches(got, want any, compare string) bool {
	if compare != "unordered" && compare != "unordered-deep" {
		return same(got, want)
	}
	deep := compare == "unordered-deep"
	got, want = normalize(got, deep), normalize(want, deep)
	return same(got, want) || (hasFloatRows(got) && matchRows(got, want, deep))
}

func normalize(v any, deep bool) any {
	items, ok := v.([]any)
	if !ok {
		return v
	}
	out := slices.Clone(items)
	if deep {
		for i, x := range out {
			out[i] = normalize(x, deep)
		}
	}
	slices.SortFunc(out, order)
	return out
}

// order sorts numbers by value and lists element by element.
func order(a, b any) int {
	switch x := a.(type) {
	case []any:
		if y, ok := b.([]any); ok {
			return slices.CompareFunc(x, y, order)
		}
	case int64:
		if y, ok := b.(int64); ok {
			return cmp.Compare(x, y)
		}
	case float64:
		if y, ok := b.(float64); ok {
			return cmp.Compare(x, y)
		}
	}
	return cmp.Compare(fmt.Sprint(a), fmt.Sprint(b))
}

func hasFloatRows(v any) bool {
	items, _ := v.([]any)
	return slices.ContainsFunc(items, func(row any) bool {
		cells, ok := row.([]any)
		return ok && (hasFloatRows(row) || slices.ContainsFunc(cells, func(x any) bool {
			_, isFloat := x.(float64)
			return isFloat
		}))
	})
}

// matchRows pairs up rows of floats one by one. Sorting is not enough for them: values that
// differ only within the tolerance can put equal rows in a different order.
func matchRows(a, b any, deep bool) bool {
	x, okX := a.([]any)
	y, okY := b.([]any)
	if !okX || !okY {
		return same(a, b)
	}
	if len(x) != len(y) {
		return false
	}
	left := slices.Clone(y)
	for _, row := range x {
		i := slices.IndexFunc(left, func(other any) bool {
			if deep {
				return matchRows(row, other, deep)
			}
			return same(row, other)
		})
		if i < 0 {
			return false
		}
		left = slices.Delete(left, i, i+1)
	}
	return true
}

func same(a, b any) bool {
	switch x := a.(type) {
	case []any:
		y, ok := b.([]any)
		if !ok || len(x) != len(y) {
			return false
		}
		for i := range x {
			if !same(x[i], y[i]) {
				return false
			}
		}
		return true
	case float64:
		y, ok := b.(float64)
		return ok && (x == y || math.Abs(x-y) <= 1e-5)
	}
	return a == b
}

func toJSON(v any) string {
	b, err := json.Marshal(v)
	if err != nil {
		return fmt.Sprint(v)
	}
	return string(b)
}

func show(v any) string {
	s := toJSON(v)
	if len(s) > 300 {
		return s[:300] + "..."
	}
	return s
}
