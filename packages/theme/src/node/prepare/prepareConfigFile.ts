import { getModulePath } from "@vuepress/helper";
import type { App } from "vuepress/core";

import type { ThemeStatus } from "../config/index.js";
import type { ThemeBehaviorOptions } from "../typings/index.js";
import { BUNDLE_FOLDER, CLIENT_FOLDER } from "../utils.js";

const scrollBehaviorCode = `\
    const { currentRoute } = router;
    const { scrollBehavior } = router.options;

    // VuePress rc.32+ restores the scroll position right after the route
    // changes, before the page transition has inserted the new page. For a
    // cross-page hash navigation, the target element does not exist yet, so
    // the restoration scrolls to the top of the page, where
    // active-header-links clears the hash. Skip that restoration, and
    // restore the anchor ourselves once the new page has been inserted.
    if (!scrollBehavior) {
      let pendingAnchor = "";

      const isCrossPageHash = (location) =>
        Boolean(location.hash) &&
        location.path !== currentRoute.value.path &&
        currentRoute.value.matched.length > 0;

      for (const method of ["push", "replace"]) {
        const navigate = router[method].bind(router);

        router[method] = (to, ...args) => {
          const location = router.resolve(to);

          // The page transition has not inserted the new page yet, so
          // active-header-links would derive the hash from the old page and
          // the previous scroll position. Ignore those updates until the
          // anchor has been restored.
          if (
            method === "replace" &&
            pendingAnchor &&
            location.path === currentRoute.value.path &&
            location.hash !== pendingAnchor
          )
            return Promise.resolve();

          if (isCrossPageHash(location)) {
            pendingAnchor = location.hash;

            return navigate(
              withoutScrollRestoration({
                path: location.path,
                query: location.query,
                hash: location.hash,
                state: typeof to === "object" ? to.state : undefined,
              }),
              ...args,
            );
          }

          return navigate(to, ...args);
        };
      }

      router.afterEach(async (to, _from, failure) => {
        if (!pendingAnchor) return;

        const hash = pendingAnchor;

        if (failure || to.hash !== hash) {
          if (pendingAnchor === hash) pendingAnchor = "";

          return;
        }

        // Wait for the page transition to insert the new page, then restore
        // the anchor before pending hash updates are accepted again.
        await nextTick();
        await scrollPromise.wait();

        if (pendingAnchor !== hash) return;

        pendingAnchor = "";

        // The hash may be URI-encoded, so also try the decoded value.
        let element = null;

        if (typeof document !== "undefined") {
          element = document.getElementById(hash.slice(1));

          if (!element) {
            try {
              element =
                document.querySelector(hash) ||
                document.getElementById(decodeURIComponent(hash.slice(1)));
            } catch {
              // ignore invalid selectors or URI sequences
            }
          }
        }

        // A broken anchor should still land at the top of the new page.
        if (element)
          element.scrollIntoView({ behavior: "instant", block: "start" });
        else window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      });
    }

    // Restore the scroll position after the transition ourselves so hash
    // targets exist when they are scrolled into view.
    router.options.scrollBehavior = scrollBehavior
      ? async (...args) => {
          await scrollPromise.wait();

          return scrollBehavior(...args);
        }
      : async (to, _from, savedPosition) => {
          await scrollPromise.wait();

          if (savedPosition) return savedPosition;
          if (to.hash) return { el: to.hash };

          return { top: 0 };
        };
`;

export const prepareConfigFile = (
  app: App,
  { enableCatalog, enableBlog, enableEncrypt, enableIcon }: ThemeStatus,
  { custom }: ThemeBehaviorOptions,
): Promise<string> => {
  const imports: string[] = [];
  const enhances: string[] = [];
  const setups: string[] = [];
  const actions: string[] = [];
  const layouts = [];

  const targetFolder = custom ? CLIENT_FOLDER : BUNDLE_FOLDER;

  if (enableCatalog) {
    imports.push(
      `import { defineCatalogInfoGetter } from "${getModulePath(
        "@vuepress/plugin-catalog/client",
        import.meta,
      )}"`,
      `import { h } from "vue"`,
      `import { resolveComponent } from "vue"`,
    );
    actions.push(`\
defineCatalogInfoGetter((meta) => {
  const title = meta.title;
  const shouldIndex = meta.index ?? true;
  const icon = meta.icon;

  return shouldIndex ? {
    title,
    content: icon ? () =>[h(resolveComponent("VPIcon"), { icon, sizing: "both" }), title] : null,
    order: meta.order,
    index: meta.index,
  } : null;
});`);
  }

  if (enableBlog) {
    imports.push(
      `import { Blog, BloggerInfo, SocialMedias, setupBlog } from "${targetFolder}/exports/blog.js";`,
      `import "${CLIENT_FOLDER}/styles/blog/layout.scss";`,
    );
    enhances.push(
      `app.component("BloggerInfo", BloggerInfo);`,
      `app.component("SocialMedias", SocialMedias);`,
    );
    setups.push("setupBlog();");
    layouts.push("Blog");
  }

  if (enableEncrypt) {
    imports.push(
      `import { GlobalEncrypt, LocalEncrypt } from "${targetFolder}/exports/encrypt.js";`,
    );

    enhances.push(
      `app.component("GlobalEncrypt", GlobalEncrypt);`,
      `app.component("LocalEncrypt", LocalEncrypt);`,
    );
  }

  if (!enableIcon) {
    imports.push(
      `import noopComponent from "${getModulePath("@vuepress/helper/noopComponent", import.meta)}"`,
    );
    enhances.push(`app.component("VPIcon", noopComponent);`);
  }

  return app.writeTemp(
    `theme-hope/config.js`,
    `\
import { Layout, NotFound, injectDarkMode, setupDarkMode, setupSidebarItems, scrollPromise } from "${targetFolder}/exports/base.js";

import { nextTick } from "vue";
import { withoutScrollRestoration } from "vuepress/client";

${imports.join("\n")}

import "${getModulePath("@vuepress/helper/colors.css", import.meta)}";
import "${getModulePath("@vuepress/helper/normalize.css", import.meta)}";
import "${getModulePath("@vuepress/helper/sr-only.css", import.meta)}";
import "${CLIENT_FOLDER}/styles/index.scss";

${actions.join("\n")}

export default {
  enhance: ({ app, router }) => {
${scrollBehaviorCode}
    // inject global properties
    injectDarkMode(app);

${enhances.map((item) => `    ${item}`).join("\n")}
  },
  setup: () => {
    setupDarkMode();
    setupSidebarItems();
${setups.map((item) => `    ${item}`).join("\n")}
  },
  layouts: {
    Layout,
    NotFound,
${layouts.map((item) => `    ${item},`).join("\n")}
  }
};
`,
  );
};
