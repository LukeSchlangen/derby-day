import React from 'react';
import { createRoot } from 'react-dom/client';

import { createStore, applyMiddleware } from 'redux';
import { Provider } from 'react-redux';
import { thunk } from 'redux-thunk';
import logger from 'redux-logger';


import './index.css';
import App from './components/App/App';

import reducer from './redux/reducers';
// Initializing to an empty object, but here is where you could
// preload your redux state with initial values (from localStorage, perhaps)
const preloadedState = {};

const middlewares = [];

if (process.env.NODE_ENV === 'development') {
  middlewares.push(logger);
}
middlewares.push(thunk);

const store = createStore(
  reducer,
  preloadedState,
  applyMiddleware(...middlewares),
);

const container = document.getElementById('root');
const root = createRoot(container);

root.render(
  <Provider store={store}>
    <App />
  </Provider>
);
