import React from "react";
import ReactDOM from "react-dom/client";
import { Provider } from "react-redux";
// Bootstrap должен идти ДО App: иначе его .navbar перебивает
// позиционирование таббара из MobileApp.css
import "bootstrap/dist/css/bootstrap.min.css";
import "./index.css";
import App from "./App.tsx";
import { store } from "./store";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </React.StrictMode>
);
