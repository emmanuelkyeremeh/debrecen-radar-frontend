const base=(import.meta.env.VITE_API_BASE_URL||'').replace(/\/$/,'');
export const apiUrl=path=>`${base}/api/${path}`;
