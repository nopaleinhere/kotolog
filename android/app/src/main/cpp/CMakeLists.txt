cmake_minimum_required(VERSION 3.22.1)
project("kotolog_security")

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

add_library(
    kotolog_security
    SHARED
    kotolog_security.cpp
)

target_compile_options(
    kotolog_security
    PRIVATE
    $<$<CONFIG:Release>:-O2 -fvisibility=hidden -fvisibility-inlines-hidden -ffunction-sections -fdata-sections>
)

target_link_options(
    kotolog_security
    PRIVATE
    $<$<CONFIG:Release>:-Wl,--gc-sections -Wl,--exclude-libs,ALL>
)

find_library(log-lib log)

target_link_libraries(
    kotolog_security
    ${log-lib}
)
