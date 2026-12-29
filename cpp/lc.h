// Runs solutions against the shared case files in /cases.
#pragma once

#include <bits/stdc++.h>

#include "doctest.h"
#include "json.hpp"

using namespace std;

struct ListNode {
    int val;
    ListNode* next;
    ListNode() : val(0), next(nullptr) {}
    ListNode(int x) : val(x), next(nullptr) {}
    ListNode(int x, ListNode* next) : val(x), next(next) {}
};

struct TreeNode {
    int val;
    TreeNode* left;
    TreeNode* right;
    TreeNode() : val(0), left(nullptr), right(nullptr) {}
    TreeNode(int x) : val(x), left(nullptr), right(nullptr) {}
    TreeNode(int x, TreeNode* left, TreeNode* right) : val(x), left(left), right(right) {}
};

namespace lc {

using json = nlohmann::json;

// Stops encoding when a buggy solution returns a cyclic list or tree.
inline constexpr size_t kMaxNodes = 200'000;

template <class T> inline constexpr bool is_vector = false;
template <class T> inline constexpr bool is_vector<vector<T>> = true;

inline TreeNode* buildTree(const json& items) {
    if (items.empty() || items[0].is_null()) return nullptr;
    auto* root = new TreeNode(items[0].get<int>());
    queue<TreeNode*> parents;
    parents.push(root);
    for (size_t i = 1; i < items.size();) {
        if (parents.empty()) throw runtime_error("tree has values below a missing parent");
        TreeNode* parent = parents.front();
        parents.pop();
        for (TreeNode** child : {&parent->left, &parent->right}) {
            if (i < items.size() && !items[i].is_null()) {
                *child = new TreeNode(items[i].get<int>());
                parents.push(*child);
            }
            ++i;
        }
    }
    return root;
}

// Nodes are never freed: each test is a short-lived process.
template <class T> T decode(const json& j) {
    if constexpr (is_same_v<T, ListNode*>) {
        ListNode dummy;
        ListNode* tail = &dummy;
        for (const json& x : j) tail = tail->next = new ListNode(x.get<int>());
        return dummy.next;
    } else if constexpr (is_same_v<T, TreeNode*>) {
        return buildTree(j);
    } else if constexpr (is_same_v<T, char>) {
        auto s = j.get<string>();
        if (s.size() != 1) throw runtime_error("expected a single character, got " + j.dump());
        return s[0];
    } else if constexpr (is_vector<T>) {
        if (!j.is_array()) throw runtime_error("expected an array, got " + j.dump());
        T out;
        out.reserve(j.size());
        for (const json& x : j) out.push_back(decode<typename T::value_type>(x));
        return out;
    } else {
        return j.get<T>();
    }
}

template <class T> json encode(const T& v) {
    if constexpr (is_same_v<T, ListNode*>) {
        json out = json::array();
        for (auto* n = v; n && out.size() < kMaxNodes; n = n->next) out.push_back(n->val);
        return out;
    } else if constexpr (is_same_v<T, TreeNode*>) {
        json out = json::array();
        deque<TreeNode*> todo{v};
        while (!todo.empty() && out.size() < kMaxNodes) {
            TreeNode* n = todo.front();
            todo.pop_front();
            if (!n) {
                out.push_back(nullptr);
                continue;
            }
            out.push_back(n->val);
            todo.push_back(n->left);
            todo.push_back(n->right);
        }
        while (!out.empty() && out.back().is_null()) out.erase(out.size() - 1);
        return out;
    } else if constexpr (is_same_v<T, char>) {
        return string(1, v);
    } else if constexpr (is_vector<T>) {
        json out = json::array();
        for (const auto& x : v) out.push_back(encode<typename T::value_type>(x));
        return out;
    } else {
        return v;
    }
}

inline json normalize(json v, const string& compare) {
    if (!v.is_array() || compare == "exact") return v;
    if (compare == "unordered-deep") {
        for (json& x : v) x = normalize(x, compare);
    }
    std::sort(v.begin(), v.end());
    return v;
}

inline bool same(const json& a, const json& b) {
    if (a.is_array() && b.is_array()) {
        if (a.size() != b.size()) return false;
        for (size_t i = 0; i < a.size(); ++i) {
            if (!same(a[i], b[i])) return false;
        }
        return true;
    }
    if (a.is_number_float() && b.is_number()) {
        double x = a.get<double>(), y = b.get<double>();
        return x == y || std::abs(x - y) <= 1e-5;
    }
    return a == b;
}

inline bool hasFloatRows(const json& v) {
    return v.is_array() && ranges::any_of(v, [](const json& row) {
        return row.is_array() && (hasFloatRows(row) || ranges::any_of(row, [](const json& x) { return x.is_number_float(); }));
    });
}

// Pairs up rows of floats one by one. Sorting is not enough for them: values that differ only
// within the tolerance can put equal rows in a different order.
inline bool matchRows(const json& a, const json& b, bool deep) {
    if (!a.is_array() || !b.is_array()) return same(a, b);
    if (a.size() != b.size()) return false;
    vector<bool> used(b.size());
    for (const json& row : a) {
        size_t i = 0;
        while (i < b.size() && (used[i] || !(deep ? matchRows(row, b[i], deep) : same(row, b[i])))) ++i;
        if (i == b.size()) return false;
        used[i] = true;
    }
    return true;
}

// Compares two encoded values the way the case file asks for.
inline bool matches(json got, json want, const string& compare) {
    got = normalize(std::move(got), compare);
    want = normalize(std::move(want), compare);
    if (same(got, want)) return true;
    return compare != "exact" && hasFloatRows(got) && matchRows(got, want, compare == "unordered-deep");
}

inline string show(const json& v) {
    string s = v.dump();
    return s.size() > 300 ? s.substr(0, 300) + "..." : s;
}

inline json load(const string& id) {
    string path = string(LC_CASES_DIR) + "/" + id + ".json";
    ifstream in(path);
    if (!in) throw runtime_error("not found: " + path);
    json file = json::parse(in);
    if (file.value("cases", json::array()).empty()) throw runtime_error("no cases yet: " + path);
    string compare = file.value("compare", "exact");
    if (compare != "exact" && compare != "unordered" && compare != "unordered-deep") {
        throw runtime_error("unknown compare: " + compare);
    }
    file["compare"] = compare;
    return file;
}

inline string pending(const string& id, const vector<string>& lines, const json& got) {
    string s = "no expected value yet. Paste this into LeetCode's custom testcase,\n"
               "then copy its Expected into cases/" + id + ".json:\n\n";
    for (const string& line : lines) s += line + "\n";
    return s + "\nyour output: " + show(got);
}

template <class... A> tuple<decay_t<A>...> decodeArgs(const json& in) {
    if (in.size() != sizeof...(A)) {
        throw runtime_error("case has " + to_string(in.size()) + " arguments, function takes " +
                            to_string(sizeof...(A)));
    }
    return [&]<size_t... I>(index_sequence<I...>) {
        return tuple<decay_t<A>...>{decode<decay_t<A>>(in[I])...};
    }(index_sequence_for<A...>{});
}

template <class C, class R, class... A> void runCases(const string& id, R (C::*f)(A...)) {
    json file = load(id);
    for (const json& c : file["cases"]) {
        string name = c.at("name");
        INFO("case: ", name);
        auto args = decodeArgs<A...>(c.at("input"));
        C obj;
        json got, want;
        bool hasExpected = c.contains("expected");
        auto call = [&](auto&... a) -> R { return (obj.*f)(a...); };

        auto start = chrono::steady_clock::now();
        auto report = [&] {
            chrono::duration<double, milli> ms = chrono::steady_clock::now() - start;
            cout << id << " " << name << ": " << ms.count() << " ms\n";
        };
        if constexpr (is_void_v<R>) {
            std::apply(call, args);
            report();
            using First = tuple_element_t<0, decltype(args)>;
            got = encode<First>(std::get<0>(args));
            if (hasExpected) want = encode<First>(decode<First>(c["expected"]));
        } else {
            decay_t<R> result = std::apply(call, args);
            report();
            got = encode<decay_t<R>>(result);
            if (hasExpected) want = encode<decay_t<R>>(decode<decay_t<R>>(c["expected"]));
        }

        if (!hasExpected) {
            vector<string> lines;
            for (const json& x : c["input"]) lines.push_back(x.dump());
            FAIL_CHECK(pending(id, lines, got));
            continue;
        }
        bool ok = matches(got, want, file["compare"]);
        CHECK_MESSAGE(ok, "\ninput: ", show(c["input"]), "\n  got: ", show(got), "\n want: ", show(want));
    }
}

// Calls f once per case. If f returns nothing, its first argument is checked instead.
// Naming the signature, as in run<int(string)>(...), picks one of several overloads.
template <class Signature, class C> void run(const string& id, Signature C::*f) {
    runCases(id, f);
}

// Replays operation sequences. C++ has no reflection, so methods are registered by name.
template <class T> class Design {
public:
    explicit Design(string id) : id(std::move(id)) {}

    template <class... A> Design& ctor() {
        make = [](const json& in) {
            // The object may keep references to its arguments, so they are freed after it.
            auto args = make_shared<tuple<decay_t<A>...>>(decodeArgs<A...>(in));
            T* obj = std::apply([](auto&... a) { return new T(a...); }, *args);
            return shared_ptr<T>(obj, [args](T* p) { delete p; });
        };
        return *this;
    }

    // As with run, method<void(int)>(...) picks one of several overloads.
    template <class Signature> Design& method(const string& name, Signature T::*f) {
        add(name, f);
        return *this;
    }

    void run() {
        json file = load(id);
        for (const json& c : file["cases"]) {
            string name = c.at("name");
            INFO("case: ", name);
            const json &ops = c.at("ops"), &args = c.at("args");
            bool hasExpected = c.contains("expected");
            if (ops.empty() || ops.size() != args.size() ||
                (hasExpected && c["expected"].size() != ops.size())) {
                throw runtime_error("ops, args and expected must have the same non-zero length");
            }
            shared_ptr<T> obj = make(args[0]);
            json results = json::array({nullptr});
            for (size_t i = 1; i < ops.size(); ++i) {
                string op = ops[i];
                auto it = methods.find(op);
                if (it == methods.end()) throw runtime_error("no method registered for " + op);
                auto [got, want] = it->second(*obj, args[i], hasExpected ? &c["expected"][i] : nullptr);
                results.push_back(got);
                if (!hasExpected) continue;
                bool ok = matches(got, want, file["compare"]);
                CHECK_MESSAGE(ok, "\nstep ", i, ": ", op, show(args[i]), "\n  got: ", show(got),
                              "\n want: ", show(want));
                if (!ok) break;
            }
            if (!hasExpected) FAIL_CHECK(pending(id, {ops.dump(), args.dump()}, results));
        }
    }

private:
    template <class R, class... A> void add(const string& name, R (T::*f)(A...)) {
        methods[name] = [f](T& obj, const json& in, const json* expected) -> pair<json, json> {
            auto args = decodeArgs<A...>(in);
            auto call = [&](auto&... a) -> R { return (obj.*f)(a...); };
            if constexpr (is_void_v<R>) {
                std::apply(call, args);
                return {nullptr, nullptr};
            } else {
                using V = decay_t<R>;
                json got = encode<V>(std::apply(call, args));
                return {got, expected ? encode<V>(decode<V>(*expected)) : json()};
            }
        };
    }

    string id;
    function<shared_ptr<T>(const json&)> make;
    map<string, function<pair<json, json>(T&, const json&, const json*)>> methods;
};

}  // namespace lc
