# syntax=docker/dockerfile:1

# ---- build -------------------------------------------------------------------------------
FROM eclipse-temurin:25-jdk AS build
WORKDIR /workspace
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -B -q dependency:go-offline
COPY src src
RUN ./mvnw -B -q package -DskipTests

# ---- run ---------------------------------------------------------------------------------
FROM eclipse-temurin:25-jre
RUN useradd --system --create-home --uid 10001 playme \
 && mkdir -p /data/media \
 && chown -R playme:playme /data
USER playme
WORKDIR /app
COPY --from=build /workspace/target/playme-*.jar app.jar

ENV SPRING_PROFILES_ACTIVE=prod \
    PLAYME_MEDIA_DIR=/data/media \
    JAVA_OPTS="-XX:MaxRAMPercentage=75"

VOLUME ["/data/media"]
EXPOSE 8080

# bash is present in the base image; this avoids needing curl/wget.
HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=3 \
  CMD ["bash", "-c", "exec 3<>/dev/tcp/127.0.0.1/8080 && printf 'GET /actuator/health/liveness HTTP/1.0\\r\\n\\r\\n' >&3 && grep -q UP <&3"]

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -Djava.awt.headless=true -jar /app/app.jar"]
