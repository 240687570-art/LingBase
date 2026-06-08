export const ROLE_PERMISSIONS = {
    owner: {
        database: "admin",
        auth: "admin",
        storage: "admin",
        billing: "admin",
        settings: "admin",
    },
    admin: {
        database: "admin",
        auth: "admin",
        storage: "admin",
        billing: "write",
        settings: "admin",
    },
    developer: {
        database: "write",
        auth: "write",
        storage: "write",
        billing: "read",
        settings: "read",
    },
    viewer: {
        database: "read",
        auth: "read",
        storage: "read",
        billing: "read",
        settings: "read",
    },
};
//# sourceMappingURL=index.js.map