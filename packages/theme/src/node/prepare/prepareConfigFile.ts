import { getModulePath } from "@vuepress/helper";
import type { App } from "vuepress/core";

import type { ThemeStatus } from "../config/index.js";
import type { ThemeBehaviorOptions } from "../typings/index.js";
import { BUNDLE_FOLDER, CLIENT_FOLDER } from "../utils.js";

const scrollBehaviorCode = `\
    const { currentRoute } = router;

    // The theme's default scroll behavior, also used to detect whether the
    // site has replaced it with a custom one.
    const themeScrollBehavior = async (to, _from, savedPosition) => {
      await scrollPromise.wait();

      if (savedPosition) return savedPosition;
      if (to.hash) return { el: to.hash };

      return { top: 0 };
    };

    const hasCustomScrollBehavior = () =>
      router.options.scrollBehavior !== themeScrollBehavior;

    // VuePress rc.32+ restores the scroll position right after the route
    // changes, before the page transition has inserted the new page. For a
    // cross-page hash navigation, the target element does not exist yet, so
    // the restoration scrolls to the top of the page, where
    // active-header-links clears the hash. Skip that restoration, and
    // restore the anchor ourselves once the new page has been inserted.
    let pendingAnchor = "";
    let pendingPath = "";
    let pendingToken = 0;

    const clearPendingAnchor = () => {
      pendingAnchor = "";
      pendingPath = "";
      pendingToken += 1;
    };

    const isCrossPageHash = (location) =>
      Boolean(location.hash) &&
      location.path !== currentRoute.value.path &&
      currentRoute.value.matched.length > 0;

    // Clear the pending anchor when a navigation never reaches afterEach,
    // e.g. when a route component fails to load.
    router.onError((_error, to) => {
      if (!pendingAnchor) return;
      if (to && (to.path !== pendingPath || to.hash !== pendingAnchor)) return;

      clearPendingAnchor();
    });

    for (const method of ["push", "replace"]) {
      const navigate = router[method].bind(router);

      router[method] = (to, ...args) => {
        if (hasCustomScrollBehavior()) return navigate(to, ...args);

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
          pendingPath = location.path;
          pendingToken += 1;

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
      if (!pendingAnchor || hasCustomScrollBehavior()) {
        clearPendingAnchor();

        return;
      }

      const hash = pendingAnchor;
      const token = pendingToken;

      if (failure || to.hash !== hash) {
        if (pendingToken === token) clearPendingAnchor();

        return;
      }

      // Wait for the page transition to insert the new page, then restore
      // the anchor before pending hash updates are accepted again.
      await nextTick();
      await scrollPromise.wait();

      if (pendingToken !== token) return;

      clearPendingAnchor();

      let element = null;

      if (typeof document !== "undefined") {
        element = document.getElementById(hash.slice(1));

        if (!element) {
          try {
            element = document.getElementById(decodeURIComponent(hash.slice(1)));
          } catch {
            // ignore invalid URI sequences
          }
        }
      }

      // A broken anchor should still land at the top of the new page.
      if (element)
        element.scrollIntoView({ behavior: "instant", block: "start" });
      else if (typeof window !== "undefined")
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    });

    // Restore the scroll position after the transition ourselves so hash
    // targets exist when they are scrolled into view.
    const customScrollBehavior = router.options.scrollBehavior;

    router.options.scrollBehavior = customScrollBehavior
      ? async (...args) => {
          await scrollPromise.wait();

          return customScrollBehavior(...args);
        }
      : themeScrollBehavior;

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
