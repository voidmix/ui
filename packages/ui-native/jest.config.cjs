module.exports = {
  preset: "@react-native/jest-preset",
  testMatch: ["**/tests/*.native.jsx"],
  transformIgnorePatterns: ["node_modules/(?!(?:\\.bun/|(?:jest-)?react-native/|@react-native/))"],
  transform: { "^.+\\.jsx?$": "babel-jest" },
};
