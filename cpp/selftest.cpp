#include "lc.h"

// These use cases/selftest-*.json to check the runner itself.

class Probe {
public:
    TreeNode* tree(TreeNode* root) { return root; }
    void inPlace(vector<char>& s) { s[0] = 'x'; }
    ListNode* second(vector<ListNode*>& lists) { return lists[1]; }
    vector<double> floats(vector<double>& v) { return v; }
    vector<vector<double>> floatRows(vector<vector<double>>& v) { return v; }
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

// Helpers may share the name of the method under test.
class Overloaded {
public:
    int same(int x) { return same(x, 0); }
    int same(int x, int extra) { return x + extra; }
    void add(int x) { add(x, 1); }
    void add(int x, int times) { n += x * times; }
    int get() { return n; }
    double half() { return n / 2.0; }
    Overloaded(int start = 0) : n(start) {}

private:
    int n;
};

TEST_CASE("overloads") {
    lc::run<int(int)>("selftest-duplicate-names", &Overloaded::same);
    lc::Design<Overloaded>("selftest-design")
        .ctor<int>()
        .method<void(int)>("add", &Overloaded::add)
        .method<int()>("get", &Overloaded::get)
        .method<double()>("half", &Overloaded::half)
        .run();
}

TEST_CASE("runner") {
    lc::run("selftest-tree", &Probe::tree);
    lc::run("selftest-inplace", &Probe::inPlace);
    lc::run("selftest-lists", &Probe::second);
    lc::run("selftest-floats", &Probe::floats);
    lc::run("selftest-float-rows", &Probe::floatRows);
    lc::Design<Counter>("selftest-design")
        .ctor<int>()
        .method("add", &Counter::add)
        .method("get", &Counter::get)
        .method("half", &Counter::half)
        .run();
}

TEST_CASE("compare") {
    auto a = lc::json::parse("[[1,2],[3]]"), b = lc::json::parse("[[3],[2,1]]");
    CHECK_FALSE(lc::matches(a, b, "exact"));
    CHECK_FALSE(lc::matches(a, b, "unordered"));
    CHECK(lc::matches(a, b, "unordered-deep"));

    auto x = lc::json::parse("[[1.0,2.0],[1.0,2.0],[3.0,4.0]]"), y = lc::json::parse("[[1.0,2.0],[3.0,4.0],[3.0,4.0]]");
    CHECK_FALSE(lc::matches(x, y, "unordered"));
    CHECK_FALSE(lc::matches(x, y, "unordered-deep"));
}
