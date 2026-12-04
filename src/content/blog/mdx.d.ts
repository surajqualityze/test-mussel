// Articles export their details as `metadata` (Next MDX guide § Frontmatter) [C-45]. The shape is
// checked when the index loads (src/content/blog/index.ts), so it is `unknown` here.
declare module "*.mdx" {
  export const metadata: unknown;
}
