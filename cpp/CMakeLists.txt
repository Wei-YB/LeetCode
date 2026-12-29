cmake_minimum_required(VERSION 3.25)
project(leetcode CXX)

set(CMAKE_CXX_STANDARD 23)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

# Two single-header libraries, downloaded once into the build folder.
function(fetch_header url file)
  set(path "${CMAKE_BINARY_DIR}/include/${file}")
  if(NOT EXISTS "${path}")
    file(DOWNLOAD "${url}" "${path}.tmp" STATUS status TLS_VERIFY ON)
    list(GET status 0 code)
    if(NOT code EQUAL 0)
      message(FATAL_ERROR "Could not download ${url}: ${status}")
    endif()
    file(RENAME "${path}.tmp" "${path}")
  endif()
endfunction()
fetch_header(https://raw.githubusercontent.com/doctest/doctest/v2.4.11/doctest/doctest.h doctest.h)
fetch_header(https://raw.githubusercontent.com/nlohmann/json/v3.11.3/single_include/nlohmann/json.hpp json.hpp)

include_directories("${CMAKE_SOURCE_DIR}" SYSTEM "${CMAKE_BINARY_DIR}/include")
add_compile_options(-Wall -Wextra -Wno-unused-parameter)
# Out-of-range indexes and invalid iterators abort with a message instead of silently passing.
add_compile_definitions(_GLIBCXX_DEBUG LC_CASES_DIR="${CMAKE_SOURCE_DIR}/../cases")
# Static, so the test programs run without MSYS2 on PATH.
add_link_options(-static)

enable_testing()
add_library(doctest_main OBJECT main.cpp)

# Every problem is its own program: each one defines a class called Solution.
file(GLOB sources CONFIGURE_DEPENDS p*.cpp selftest.cpp)
foreach(source ${sources})
  get_filename_component(name "${source}" NAME_WE)
  add_executable(${name} "${source}")
  target_link_libraries(${name} PRIVATE doctest_main)
  add_test(NAME ${name} COMMAND ${name})
  set_tests_properties(${name} PROPERTIES TIMEOUT 30)
endforeach()
