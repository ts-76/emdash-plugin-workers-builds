import { defineConfig } from "vite-plus";

export default defineConfig({
  lint: {
    ignorePatterns: ["**/dist/**", "**/node_modules/**", "src/version.ts"],
  },
  fmt: {
    sortPackageJson: false,
    ignorePatterns: [
      "**/dist/**",
      "**/node_modules/**",
      "src/version.ts",
      "**/*.md",
      "**/*.mdx",
      "**/*.yaml",
      "**/*.yml",
      "**/package-lock.json",
      "**/*.lock",
      "**/.beads/**",
    ],
  },
});
