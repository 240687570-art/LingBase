# LingBase JavaScript SDK

Prototype usage:

```ts
import { createClient } from "@lingbase/sdk-js";

const lingbase = createClient({
  baseUrl: "http://localhost:4300"
});

const project = await lingbase.createProject({
  name: "Demo SaaS"
});
```

