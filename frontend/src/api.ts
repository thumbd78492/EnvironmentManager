import axios, { AxiosResponse } from 'axios';

// --- Type Definitions ---
export interface ServerConfig {
    url: string;
    name: string;
}

export interface Subsystem { /* ... */ }
export interface StatusTree { /* ... */ }

export interface ServerPackageDetail {
    MM: string;
    T01: string;
    BS: string;
    MMDB: string;
}

export interface ServerPackageListResponse {
    message: string;
    messageId: string;
    serverPackage: {
        [key: string]: ServerPackageDetail;
    };
}

// --- Personal Backend API ---
const PERSONAL_BACKEND_URL = 'http://localhost:8080';

export const getAppConfig = (): Promise<AxiosResponse<{servers: ServerConfig[]}>> => {
    return axios.get<{servers: ServerConfig[]}>(new URL('/api/servers', PERSONAL_BACKEND_URL).toString());
};

export const saveAppConfig = (configs: ServerConfig[]): Promise<AxiosResponse> => {
    return axios.post(new URL('/api/servers', PERSONAL_BACKEND_URL).toString(), configs);
};


// --- Mock Server API Functions ---

const get = <T>(url: string, path: string): Promise<AxiosResponse<T>> => {
    try { return axios.get<T>(new URL(path, url).toString()); } catch (e) { return Promise.reject(e); }
};

const post = <T>(url: string, path: string, data: any = {}): Promise<AxiosResponse<T>> => {
    try { return axios.post<T>(new URL(path, url).toString(), data); } catch (e) { return Promise.reject(e); }
};

const del = <T>(url: string, path: string): Promise<AxiosResponse<T>> => {
    try {
        return axios.delete<T>(new URL(path, url).toString());
    } catch (e) {
        return Promise.reject(e);
    }
};

export const getStatus = (baseUrl: string) => get<{ serverStatus: StatusTree }>(baseUrl, '/status');
export const getConnection = (baseUrl: string) => get<{ connectionInfo: StatusTree }>(baseUrl, '/connection');
export const getList = (baseUrl: string) => get<ServerPackageListResponse>(baseUrl, '/list');
export const createServer = (baseUrl: string, serverPackage: string) => post(baseUrl, '/create', { serverPackage });
export const rollbackServer = (baseUrl: string) => post(baseUrl, '/rollback');
export const closeServer = (baseUrl: string) => del(baseUrl, '/close');