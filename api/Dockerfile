# syntax=docker/dockerfile:1

# ---------- Build stage ----------
FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src

# Copy only project files first so `dotnet restore` is cached until packages change
COPY Portfolio.sln ./
COPY Portfolio.Domain/Portfolio.Domain.csproj               Portfolio.Domain/
COPY Portfolio.Application/Portfolio.Application.csproj     Portfolio.Application/
COPY Portfolio.Infrastructure/Portfolio.Infrastructure.csproj Portfolio.Infrastructure/
COPY Portfolio.Api/Portfolio.Api.csproj                     Portfolio.Api/
RUN dotnet restore Portfolio.Api/Portfolio.Api.csproj

# Copy the rest of the source and publish
COPY . .
RUN dotnet publish Portfolio.Api/Portfolio.Api.csproj \
    -c Release -o /out --no-restore /p:UseAppHost=false

# ---------- Runtime stage ----------
FROM mcr.microsoft.com/dotnet/aspnet:9.0 AS final
WORKDIR /app
COPY --from=build /out .

# SQLite database lives in /data. On Render, mount a persistent disk at /data
# so the database survives redeploys. (Runs as root so the mounted disk is writable.)
RUN mkdir -p /data
ENV ConnectionStrings__Default="Data Source=/data/portfolio.db" \
    ASPNETCORE_ENVIRONMENT=Production \
    DOTNET_RUNNING_IN_CONTAINER=true \
    DOTNET_gcServer=0

# Render injects $PORT (default 10000); fall back to 8080 for local docker runs.
EXPOSE 8080
ENTRYPOINT ["/bin/sh", "-c", "ASPNETCORE_URLS=http://0.0.0.0:${PORT:-8080} exec dotnet Portfolio.Api.dll"]
