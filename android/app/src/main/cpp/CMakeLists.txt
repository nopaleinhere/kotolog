cmake_minimum_required(VERSION 3.22.1)
project("kotolog_security")

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

add_library(
    kotolog_security
    SHARED
    kotolog_security.cpp
)

find_library(log-lib log)

target_link_libraries(
    kotolog_security
    ${log-lib}
)
