import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";

import { App } from "./app.tsx";

import { router } from "./router.ts";
import { createAppStore } from "./store.ts";

const root = document.getElementById("root");
if (root === null) {
  throw new Error("Root element #root was not found");
}

const store = createAppStore();
if (store.getState().router.current === null) {
  void store.dispatch(
    router.navigateToUrl(window.location.href, { history: "replace" }),
  );
}
createRoot(root).render(
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </StrictMode>,
);
