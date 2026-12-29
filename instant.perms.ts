import type { InstantRules } from "@instantdb/admin";

const rules = {
  $default: {
    allow: {
      $default: "false",
    },
  },
  attrs: {
    allow: {
      $default: "false",
    },
  },
  items: {
    allow: {
      $default: "false",
      view: "true",
    },
  },
  reactions: {
    allow: {
      $default: "false",
      view: "true",
    },
  },
  comments: {
    allow: {
      $default: "false",
      view: "true",
    },
  },
  itemLinks: {
    allow: {
      $default: "false",
      view: "true",
    },
  },
  apiKeys: {
    allow: {
      $default: "false",
      view: "auth.id != null && auth.id in data.ref('user.id')",
    },
  },
} satisfies InstantRules;

export default rules;
