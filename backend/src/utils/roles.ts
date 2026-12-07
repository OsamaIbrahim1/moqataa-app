export enum Role {
    ADMIN = 'admin',
    USER = 'user',
    /** read-only admin used for the public demo: may call GET routes only */
    DEMO = 'demo',
}

export enum StatusPendingRequest {
    ACCEPT = 'accept',
    REJECT = 'reject',
}