@echo off
setlocal
set JAVA_HOME=D:\Java\jdk-17.0.18+8
set PATH=D:\Java\jdk-17.0.18+8\bin;%PATH%
set ANDROID_HOME=D:\Android\Sdk
set ANDROID_SDK_ROOT=D:\Android\Sdk
call gradlew.bat assembleRelease --no-daemon --console=plain --info -Dorg.gradle.java.installations.auto-download=false -Dorg.gradle.java.installations.paths=D:\Java\jdk-17.0.18+8 > build-release.log 2>&1
endlocal
