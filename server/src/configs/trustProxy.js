// Value for Express 'trust proxy', from TRUST_PROXY. Off unless set: trusting
// X-Forwarded-For without a proxy in front lets any client fake its IP.
// A number is the count of proxies; anything else goes to Express as an address list.
export const trustProxy = (value = process.env.TRUST_PROXY) => {
  if (!value || value === 'false') return false
  return /^\d+$/.test(value) ? Number(value) : value
}
