# Example: a hair salon site, before and after

Two versions of the same small business home page, for trying Awning without a client site.

```bash
npx serve examples/salon/before -l 4801
```

```bash
npx @awninghq/cli audit localhost:4801 --allow-local
```

Then serve `after` on another port and compare. `after/awning.config.json` holds the business details for `awning seo check`.
