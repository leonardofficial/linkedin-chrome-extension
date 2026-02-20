# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

LinkedIn Chrome Extension — a browser extension targeting LinkedIn. The project is in its initial state with no source code or build system yet.

## IDE

The developer uses IntelliJ/WebStorm with Prettier configured to run on save.

## Status

This is a greenfield project. When setting up, consider:
- Chrome Extension Manifest V3
- A bundler (Webpack/Vite) for building the extension
- TypeScript for type safety
- Proper `.gitignore` for node_modules, dist, and IDE files