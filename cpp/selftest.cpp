#include "lc.h"

// These use cases/selftest-*.json to check the runner itself.

class Probe {
public:
    TreeNode* tree(TreeNode* root) { return root; }
    void inPlace(vector<char>& s) { s[0] = 'x'; }
    ListNode* second(vector<ListNode*>& lists) { return lists[1]; }
};

class Counter {
public:
    Counter(int start) : n(start) {}
    void add(int x) { n += x; }
    int get() { return n; }
    double half() { return n / 2.0; }

private:
    int n;
};

// Keeps a reference to its constructor argument, as a solution may.
class Keeper {
public:
    Keeper(vector<int>& values) : values(values) {}
    int size() { return values.size(); }
    int last() { return values.back(); }

private:
    vector<int>& values;
};

TEST_CASE("constructor arguments outlive the object") {
    lc::Design<Keeper>("selftest-design-reference")
        .ctor<vector<int>&>()
        .method("size", &Keeper::size)
        .method("last", &Keeper::last)
        .run();
}

TEST_CASE("runner") {
    lc::run("selftest-tree", &Probe::tree);
    lc::run("selftest-inplace", &Probe::inPlace);
    lc::run("selftest-lists", &Probe::second);
    lc::Design<Counter>("selftest-design")
        .ctor<int>()
        .method("add", &Counter::add)
        .method("get", &Counter::get)
        .method("half", &Counter::half)
        .run();
}

TEST_CASE("compare") {
    auto a = lc::json::parse("[[1,2],[3]]"), b = lc::json::parse("[[3],[2,1]]");
    CHECK_FALSE(lc::same(a, b));
    CHECK_FALSE(lc::same(lc::normalize(a, "unordered"), lc::normalize(b, "unordered")));
    CHECK(lc::same(lc::normalize(a, "unordered-deep"), lc::normalize(b, "unordered-deep")));
}
