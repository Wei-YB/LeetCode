package lc

import "testing"

// These use cases/selftest-*.json to check the runner itself.

func TestTree(t *testing.T) {
	Run(t, "selftest-tree", func(root *TreeNode) *TreeNode { return root })
}

func TestInPlaceChars(t *testing.T) {
	Run(t, "selftest-inplace", func(s []byte) { s[0] = 'x' })
}

func TestLists(t *testing.T) {
	Run(t, "selftest-lists", func(lists []*ListNode) *ListNode { return lists[1] })
}

func TestUnorderedFloats(t *testing.T) {
	Run(t, "selftest-floats", func(v []float64) []float64 { return v })
	Run(t, "selftest-float-rows", func(v [][]float64) [][]float64 { return v })
}

type counter struct{ n int }

func newCounter(start int) counter { return counter{start} }

func (c *counter) Add(x int)     { c.n += x }
func (c *counter) Get() int      { return c.n }
func (c *counter) Half() float64 { return float64(c.n) / 2 }

func TestDesign(t *testing.T) { RunDesign(t, "selftest-design", newCounter) }

func TestSame(t *testing.T) {
	a := []any{[]any{int64(1), int64(2)}, []any{int64(3)}}
	b := []any{[]any{int64(3)}, []any{int64(2), int64(1)}}
	if matches(a, b, "exact") || matches(a, b, "unordered") {
		t.Error("different values compared equal")
	}
	if !matches(a, b, "unordered-deep") {
		t.Error("unordered-deep should ignore order at every level")
	}
	x := []any{[]any{1.0, 2.0}, []any{1.0, 2.0}, []any{3.0, 4.0}}
	y := []any{[]any{1.0, 2.0}, []any{3.0, 4.0}, []any{3.0, 4.0}}
	if matches(x, y, "unordered") || matches(x, y, "unordered-deep") {
		t.Error("rows must match one to one")
	}
}
