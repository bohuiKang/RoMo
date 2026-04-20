# syntax=docker/dockerfile:1.7

FROM gradle:8.7-jdk21 AS build

WORKDIR /app

COPY --chown=gradle:gradle . .

RUN --mount=type=cache,target=/home/gradle/.gradle,uid=1000,gid=1000 \
    --mount=type=cache,target=/app/.gradle,uid=1000,gid=1000 \
    chmod +x ./gradlew \
    && ./gradlew clean bootJar -x test --no-daemon \
    && cp "$(find build/libs -type f -name '*.jar' ! -name '*plain.jar' | head -n 1)" app.jar

FROM eclipse-temurin:21-jre

WORKDIR /app

COPY --from=build /app/app.jar app.jar

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
