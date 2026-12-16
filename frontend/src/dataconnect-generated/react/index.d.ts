import { GetMyProfileData, ListMyWorkspacesData } from '../';
import { UseDataConnectQueryResult, useDataConnectQueryOptions} from '@tanstack-query-firebase/react/data-connect';
import { UseQueryResult} from '@tanstack/react-query';
import { DataConnect } from 'firebase/data-connect';
import { FirebaseError } from 'firebase/app';


export function useGetMyProfile(options?: useDataConnectQueryOptions<GetMyProfileData>): UseDataConnectQueryResult<GetMyProfileData, undefined>;
export function useGetMyProfile(dc: DataConnect, options?: useDataConnectQueryOptions<GetMyProfileData>): UseDataConnectQueryResult<GetMyProfileData, undefined>;

export function useListMyWorkspaces(options?: useDataConnectQueryOptions<ListMyWorkspacesData>): UseDataConnectQueryResult<ListMyWorkspacesData, undefined>;
export function useListMyWorkspaces(dc: DataConnect, options?: useDataConnectQueryOptions<ListMyWorkspacesData>): UseDataConnectQueryResult<ListMyWorkspacesData, undefined>;
