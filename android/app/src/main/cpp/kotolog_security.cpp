#include <jni.h>
#include <sys/system_properties.h>
#include <unistd.h>

#include <cstdio>
#include <cstring>
#include <fstream>
#include <string>

namespace {

constexpr jint FLAG_SU_BINARY = 1 << 0;
constexpr jint FLAG_ROOT_MOUNTS = 1 << 1;
constexpr jint FLAG_HOOK_MAPS = 1 << 2;
constexpr jint FLAG_TEST_KEYS_OR_UNSECURE = 1 << 3;
constexpr jint FLAG_TRACER_PID = 1 << 4;

bool hasSuOrRootArtifacts() {
    static constexpr const char* kPaths[] = {
        "/system/bin/su",
        "/system/xbin/su",
        "/sbin/su",
        "/su/bin/su",
        "/data/local/su",
        "/data/local/bin/su",
        "/data/local/xbin/su",
        "/vendor/bin/su",
        "/data/adb/magisk",
        "/data/adb/ksu",
        "/data/adb/ap",
        "/system/bin/.ext/.su",
    };

    for (const char* path : kPaths) {
        if (access(path, F_OK) == 0) {
            return true;
        }
    }
    return false;
}

bool fileContainsAny(const char* filePath, const char* const* needles, size_t count) {
    std::ifstream file(filePath);
    if (!file.is_open()) {
        return false;
    }
    std::string line;
    while (std::getline(file, line)) {
        for (size_t i = 0; i < count; ++i) {
            if (line.find(needles[i]) != std::string::npos) {
                return true;
            }
        }
    }
    return false;
}

bool hasRootMounts() {
    static constexpr const char* kNeedles[] = {
        "magisk",
        "zygisk",
        "kernelsu",
        "apatch",
        "/sbin/.magisk",
    };
    return fileContainsAny("/proc/self/mounts", kNeedles, sizeof(kNeedles) / sizeof(kNeedles[0]));
}

bool hasHookFrameworkMaps() {
    static constexpr const char* kNeedles[] = {
        "frida",
        "xposed",
        "lsposed",
        "substrate",
        "riru",
        "zygisk",
    };
    return fileContainsAny("/proc/self/maps", kNeedles, sizeof(kNeedles) / sizeof(kNeedles[0]));
}

bool hasUnsecureBuildProps() {
    char buildTags[PROP_VALUE_MAX] = {0};
    if (__system_property_get("ro.build.tags", buildTags) > 0) {
        if (std::strstr(buildTags, "test-keys") != nullptr) {
            return true;
        }
    }
    char roSecure[PROP_VALUE_MAX] = {0};
    if (__system_property_get("ro.secure", roSecure) > 0) {
        if (std::strcmp(roSecure, "0") == 0) {
            return true;
        }
    }
    return false;
}

bool isBeingTraced() {
    std::ifstream status("/proc/self/status");
    if (!status.is_open()) {
        return false;
    }
    std::string line;
    while (std::getline(status, line)) {
        if (line.rfind("TracerPid:", 0) == 0) {
            int tracerPid = 0;
            std::sscanf(line.c_str(), "TracerPid:\t%d", &tracerPid);
            if (tracerPid == 0) {
                std::sscanf(line.c_str(), "TracerPid: %d", &tracerPid);
            }
            return tracerPid != 0;
        }
    }
    return false;
}

}  // namespace

extern "C" JNIEXPORT jint JNICALL
Java_com_sedate_kotolog_security_NativeSecurityBridge_nativeRunSecurityChecks(
    JNIEnv* /*env*/,
    jclass /*clazz*/,
    jboolean checkDebugger
) {
    jint flags = 0;
    if (hasSuOrRootArtifacts()) {
        flags |= FLAG_SU_BINARY;
    }
    if (hasRootMounts()) {
        flags |= FLAG_ROOT_MOUNTS;
    }
    if (hasHookFrameworkMaps()) {
        flags |= FLAG_HOOK_MAPS;
    }
    if (hasUnsecureBuildProps()) {
        flags |= FLAG_TEST_KEYS_OR_UNSECURE;
    }
    if (checkDebugger == JNI_TRUE && isBeingTraced()) {
        flags |= FLAG_TRACER_PID;
    }
    return flags;
}
