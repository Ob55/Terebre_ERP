// Reserved test domains (RFC 2606/6761) and the seed users' terebra.local: mail there can only bounce.
export const isTestAddress = (to: string) => /@([^@]+\.)?(local|test|example|invalid|localhost)$|@example\.(com|org|net)$/i.test(to.trim())
