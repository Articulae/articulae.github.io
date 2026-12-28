import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";
export default [
  { ignores:["**/.next/**","**/node_modules/**","**/next-env.d.ts","**/public/ort/**","**/public/audio/*min.js"] },
  ...next, ...ts,
  {settings:{next:{rootDir:"apps/web/"}}, rules:{"react/no-unescaped-entities":"off"}}
];
