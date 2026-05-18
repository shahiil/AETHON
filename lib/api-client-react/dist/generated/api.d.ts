import type { QueryKey, UseMutationOptions, UseMutationResult, UseQueryOptions, UseQueryResult } from "@tanstack/react-query";
import type { Agent, AgentChatInput, AgentMapPosition, AnthropicConversation, AnthropicConversationInput, AnthropicConversationWithMessages, AnthropicError, AnthropicMessage, AnthropicMessageInput, Discovery, HealthStatus, ListAgentsParams, ListDiscoveriesParams, ListWorldEventsParams, TickResult, WorldEvent, WorldNames, WorldPolitics, WorldStats } from "./api.schemas";
import { customFetch } from "../custom-fetch";
import type { ErrorType, BodyType } from "../custom-fetch";
type AwaitedInput<T> = PromiseLike<T> | T;
type Awaited<O> = O extends AwaitedInput<infer T> ? T : never;
type SecondParameter<T extends (...args: never) => unknown> = Parameters<T>[1];
/**
 * @summary Health check
 */
export declare const getHealthCheckUrl: () => string;
export declare const healthCheck: (options?: RequestInit) => Promise<HealthStatus>;
export declare const getHealthCheckQueryKey: () => readonly ["/api/healthz"];
export declare const getHealthCheckQueryOptions: <TData = Awaited<ReturnType<typeof healthCheck>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData> & {
    queryKey: QueryKey;
};
export type HealthCheckQueryResult = NonNullable<Awaited<ReturnType<typeof healthCheck>>>;
export type HealthCheckQueryError = ErrorType<unknown>;
/**
 * @summary Health check
 */
export declare function useHealthCheck<TData = Awaited<ReturnType<typeof healthCheck>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary List all agents
 */
export declare const getListAgentsUrl: (params?: ListAgentsParams) => string;
export declare const listAgents: (params?: ListAgentsParams, options?: RequestInit) => Promise<Agent[]>;
export declare const getListAgentsQueryKey: (params?: ListAgentsParams) => readonly ["/api/agents", ...ListAgentsParams[]];
export declare const getListAgentsQueryOptions: <TData = Awaited<ReturnType<typeof listAgents>>, TError = ErrorType<unknown>>(params?: ListAgentsParams, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listAgents>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof listAgents>>, TError, TData> & {
    queryKey: QueryKey;
};
export type ListAgentsQueryResult = NonNullable<Awaited<ReturnType<typeof listAgents>>>;
export type ListAgentsQueryError = ErrorType<unknown>;
/**
 * @summary List all agents
 */
export declare function useListAgents<TData = Awaited<ReturnType<typeof listAgents>>, TError = ErrorType<unknown>>(params?: ListAgentsParams, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listAgents>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary Get a single agent
 */
export declare const getGetAgentUrl: (id: number) => string;
export declare const getAgent: (id: number, options?: RequestInit) => Promise<Agent>;
export declare const getGetAgentQueryKey: (id: number) => readonly [`/api/agents/${number}`];
export declare const getGetAgentQueryOptions: <TData = Awaited<ReturnType<typeof getAgent>>, TError = ErrorType<void>>(id: number, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getAgent>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getAgent>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetAgentQueryResult = NonNullable<Awaited<ReturnType<typeof getAgent>>>;
export type GetAgentQueryError = ErrorType<void>;
/**
 * @summary Get a single agent
 */
export declare function useGetAgent<TData = Awaited<ReturnType<typeof getAgent>>, TError = ErrorType<void>>(id: number, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getAgent>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary Get world-wide statistics
 */
export declare const getGetWorldStatsUrl: () => string;
export declare const getWorldStats: (options?: RequestInit) => Promise<WorldStats>;
export declare const getGetWorldStatsQueryKey: () => readonly ["/api/world/stats"];
export declare const getGetWorldStatsQueryOptions: <TData = Awaited<ReturnType<typeof getWorldStats>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getWorldStats>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getWorldStats>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetWorldStatsQueryResult = NonNullable<Awaited<ReturnType<typeof getWorldStats>>>;
export type GetWorldStatsQueryError = ErrorType<unknown>;
/**
 * @summary Get world-wide statistics
 */
export declare function useGetWorldStats<TData = Awaited<ReturnType<typeof getWorldStats>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getWorldStats>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary Get all agent positions for the world map
 */
export declare const getGetWorldMapUrl: () => string;
export declare const getWorldMap: (options?: RequestInit) => Promise<AgentMapPosition[]>;
export declare const getGetWorldMapQueryKey: () => readonly ["/api/world/map"];
export declare const getGetWorldMapQueryOptions: <TData = Awaited<ReturnType<typeof getWorldMap>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getWorldMap>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getWorldMap>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetWorldMapQueryResult = NonNullable<Awaited<ReturnType<typeof getWorldMap>>>;
export type GetWorldMapQueryError = ErrorType<unknown>;
/**
 * @summary Get all agent positions for the world map
 */
export declare function useGetWorldMap<TData = Awaited<ReturnType<typeof getWorldMap>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getWorldMap>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary Political and religious breakdown
 */
export declare const getGetWorldPoliticsUrl: () => string;
export declare const getWorldPolitics: (options?: RequestInit) => Promise<WorldPolitics>;
export declare const getGetWorldPoliticsQueryKey: () => readonly ["/api/world/politics"];
export declare const getGetWorldPoliticsQueryOptions: <TData = Awaited<ReturnType<typeof getWorldPolitics>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getWorldPolitics>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getWorldPolitics>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetWorldPoliticsQueryResult = NonNullable<Awaited<ReturnType<typeof getWorldPolitics>>>;
export type GetWorldPoliticsQueryError = ErrorType<unknown>;
/**
 * @summary Political and religious breakdown
 */
export declare function useGetWorldPolitics<TData = Awaited<ReturnType<typeof getWorldPolitics>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getWorldPolitics>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary List recent world events
 */
export declare const getListWorldEventsUrl: (params?: ListWorldEventsParams) => string;
export declare const listWorldEvents: (params?: ListWorldEventsParams, options?: RequestInit) => Promise<WorldEvent[]>;
export declare const getListWorldEventsQueryKey: (params?: ListWorldEventsParams) => readonly ["/api/world/events", ...ListWorldEventsParams[]];
export declare const getListWorldEventsQueryOptions: <TData = Awaited<ReturnType<typeof listWorldEvents>>, TError = ErrorType<unknown>>(params?: ListWorldEventsParams, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listWorldEvents>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof listWorldEvents>>, TError, TData> & {
    queryKey: QueryKey;
};
export type ListWorldEventsQueryResult = NonNullable<Awaited<ReturnType<typeof listWorldEvents>>>;
export type ListWorldEventsQueryError = ErrorType<unknown>;
/**
 * @summary List recent world events
 */
export declare function useListWorldEvents<TData = Awaited<ReturnType<typeof listWorldEvents>>, TError = ErrorType<unknown>>(params?: ListWorldEventsParams, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listWorldEvents>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary List world discoveries and inventions
 */
export declare const getListDiscoveriesUrl: (params?: ListDiscoveriesParams) => string;
export declare const listDiscoveries: (params?: ListDiscoveriesParams, options?: RequestInit) => Promise<Discovery[]>;
export declare const getListDiscoveriesQueryKey: (params?: ListDiscoveriesParams) => readonly ["/api/world/discoveries", ...ListDiscoveriesParams[]];
export declare const getListDiscoveriesQueryOptions: <TData = Awaited<ReturnType<typeof listDiscoveries>>, TError = ErrorType<unknown>>(params?: ListDiscoveriesParams, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listDiscoveries>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof listDiscoveries>>, TError, TData> & {
    queryKey: QueryKey;
};
export type ListDiscoveriesQueryResult = NonNullable<Awaited<ReturnType<typeof listDiscoveries>>>;
export type ListDiscoveriesQueryError = ErrorType<unknown>;
/**
 * @summary List world discoveries and inventions
 */
export declare function useListDiscoveries<TData = Awaited<ReturnType<typeof listDiscoveries>>, TError = ErrorType<unknown>>(params?: ListDiscoveriesParams, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listDiscoveries>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary Get custom world and continent names
 */
export declare const getGetWorldNamesUrl: () => string;
export declare const getWorldNames: (options?: RequestInit) => Promise<WorldNames>;
export declare const getGetWorldNamesQueryKey: () => readonly ["/api/world/names"];
export declare const getGetWorldNamesQueryOptions: <TData = Awaited<ReturnType<typeof getWorldNames>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getWorldNames>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getWorldNames>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetWorldNamesQueryResult = NonNullable<Awaited<ReturnType<typeof getWorldNames>>>;
export type GetWorldNamesQueryError = ErrorType<unknown>;
/**
 * @summary Get custom world and continent names
 */
export declare function useGetWorldNames<TData = Awaited<ReturnType<typeof getWorldNames>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getWorldNames>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary Advance the simulation by one tick
 */
export declare const getSimulationTickUrl: () => string;
export declare const simulationTick: (options?: RequestInit) => Promise<TickResult>;
export declare const getSimulationTickMutationOptions: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof simulationTick>>, TError, void, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof simulationTick>>, TError, void, TContext>;
export type SimulationTickMutationResult = NonNullable<Awaited<ReturnType<typeof simulationTick>>>;
export type SimulationTickMutationError = ErrorType<unknown>;
/**
 * @summary Advance the simulation by one tick
 */
export declare const useSimulationTick: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof simulationTick>>, TError, void, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof simulationTick>>, TError, void, TContext>;
/**
 * @summary List all conversations
 */
export declare const getListAnthropicConversationsUrl: () => string;
export declare const listAnthropicConversations: (options?: RequestInit) => Promise<AnthropicConversation[]>;
export declare const getListAnthropicConversationsQueryKey: () => readonly ["/api/anthropic/conversations"];
export declare const getListAnthropicConversationsQueryOptions: <TData = Awaited<ReturnType<typeof listAnthropicConversations>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listAnthropicConversations>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof listAnthropicConversations>>, TError, TData> & {
    queryKey: QueryKey;
};
export type ListAnthropicConversationsQueryResult = NonNullable<Awaited<ReturnType<typeof listAnthropicConversations>>>;
export type ListAnthropicConversationsQueryError = ErrorType<unknown>;
/**
 * @summary List all conversations
 */
export declare function useListAnthropicConversations<TData = Awaited<ReturnType<typeof listAnthropicConversations>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listAnthropicConversations>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary Create a new conversation
 */
export declare const getCreateAnthropicConversationUrl: () => string;
export declare const createAnthropicConversation: (anthropicConversationInput: AnthropicConversationInput, options?: RequestInit) => Promise<AnthropicConversation>;
export declare const getCreateAnthropicConversationMutationOptions: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof createAnthropicConversation>>, TError, {
        data: BodyType<AnthropicConversationInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof createAnthropicConversation>>, TError, {
    data: BodyType<AnthropicConversationInput>;
}, TContext>;
export type CreateAnthropicConversationMutationResult = NonNullable<Awaited<ReturnType<typeof createAnthropicConversation>>>;
export type CreateAnthropicConversationMutationBody = BodyType<AnthropicConversationInput>;
export type CreateAnthropicConversationMutationError = ErrorType<unknown>;
/**
 * @summary Create a new conversation
 */
export declare const useCreateAnthropicConversation: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof createAnthropicConversation>>, TError, {
        data: BodyType<AnthropicConversationInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof createAnthropicConversation>>, TError, {
    data: BodyType<AnthropicConversationInput>;
}, TContext>;
/**
 * @summary Get conversation with messages
 */
export declare const getGetAnthropicConversationUrl: (id: number) => string;
export declare const getAnthropicConversation: (id: number, options?: RequestInit) => Promise<AnthropicConversationWithMessages>;
export declare const getGetAnthropicConversationQueryKey: (id: number) => readonly [`/api/anthropic/conversations/${number}`];
export declare const getGetAnthropicConversationQueryOptions: <TData = Awaited<ReturnType<typeof getAnthropicConversation>>, TError = ErrorType<AnthropicError>>(id: number, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getAnthropicConversation>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getAnthropicConversation>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetAnthropicConversationQueryResult = NonNullable<Awaited<ReturnType<typeof getAnthropicConversation>>>;
export type GetAnthropicConversationQueryError = ErrorType<AnthropicError>;
/**
 * @summary Get conversation with messages
 */
export declare function useGetAnthropicConversation<TData = Awaited<ReturnType<typeof getAnthropicConversation>>, TError = ErrorType<AnthropicError>>(id: number, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getAnthropicConversation>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary Delete a conversation
 */
export declare const getDeleteAnthropicConversationUrl: (id: number) => string;
export declare const deleteAnthropicConversation: (id: number, options?: RequestInit) => Promise<void>;
export declare const getDeleteAnthropicConversationMutationOptions: <TError = ErrorType<AnthropicError>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof deleteAnthropicConversation>>, TError, {
        id: number;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof deleteAnthropicConversation>>, TError, {
    id: number;
}, TContext>;
export type DeleteAnthropicConversationMutationResult = NonNullable<Awaited<ReturnType<typeof deleteAnthropicConversation>>>;
export type DeleteAnthropicConversationMutationError = ErrorType<AnthropicError>;
/**
 * @summary Delete a conversation
 */
export declare const useDeleteAnthropicConversation: <TError = ErrorType<AnthropicError>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof deleteAnthropicConversation>>, TError, {
        id: number;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof deleteAnthropicConversation>>, TError, {
    id: number;
}, TContext>;
/**
 * @summary List messages in a conversation
 */
export declare const getListAnthropicMessagesUrl: (id: number) => string;
export declare const listAnthropicMessages: (id: number, options?: RequestInit) => Promise<AnthropicMessage[]>;
export declare const getListAnthropicMessagesQueryKey: (id: number) => readonly [`/api/anthropic/conversations/${number}/messages`];
export declare const getListAnthropicMessagesQueryOptions: <TData = Awaited<ReturnType<typeof listAnthropicMessages>>, TError = ErrorType<unknown>>(id: number, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listAnthropicMessages>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof listAnthropicMessages>>, TError, TData> & {
    queryKey: QueryKey;
};
export type ListAnthropicMessagesQueryResult = NonNullable<Awaited<ReturnType<typeof listAnthropicMessages>>>;
export type ListAnthropicMessagesQueryError = ErrorType<unknown>;
/**
 * @summary List messages in a conversation
 */
export declare function useListAnthropicMessages<TData = Awaited<ReturnType<typeof listAnthropicMessages>>, TError = ErrorType<unknown>>(id: number, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listAnthropicMessages>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary Send a message and receive an AI response (SSE stream)
 */
export declare const getSendAnthropicMessageUrl: (id: number) => string;
export declare const sendAnthropicMessage: (id: number, anthropicMessageInput: AnthropicMessageInput, options?: RequestInit) => Promise<unknown>;
export declare const getSendAnthropicMessageMutationOptions: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof sendAnthropicMessage>>, TError, {
        id: number;
        data: BodyType<AnthropicMessageInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof sendAnthropicMessage>>, TError, {
    id: number;
    data: BodyType<AnthropicMessageInput>;
}, TContext>;
export type SendAnthropicMessageMutationResult = NonNullable<Awaited<ReturnType<typeof sendAnthropicMessage>>>;
export type SendAnthropicMessageMutationBody = BodyType<AnthropicMessageInput>;
export type SendAnthropicMessageMutationError = ErrorType<unknown>;
/**
 * @summary Send a message and receive an AI response (SSE stream)
 */
export declare const useSendAnthropicMessage: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof sendAnthropicMessage>>, TError, {
        id: number;
        data: BodyType<AnthropicMessageInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof sendAnthropicMessage>>, TError, {
    id: number;
    data: BodyType<AnthropicMessageInput>;
}, TContext>;
/**
 * @summary Chat with an agent (SSE stream)
 */
export declare const getChatWithAgentUrl: (id: number) => string;
export declare const chatWithAgent: (id: number, agentChatInput: AgentChatInput, options?: RequestInit) => Promise<unknown>;
export declare const getChatWithAgentMutationOptions: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof chatWithAgent>>, TError, {
        id: number;
        data: BodyType<AgentChatInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof chatWithAgent>>, TError, {
    id: number;
    data: BodyType<AgentChatInput>;
}, TContext>;
export type ChatWithAgentMutationResult = NonNullable<Awaited<ReturnType<typeof chatWithAgent>>>;
export type ChatWithAgentMutationBody = BodyType<AgentChatInput>;
export type ChatWithAgentMutationError = ErrorType<unknown>;
/**
 * @summary Chat with an agent (SSE stream)
 */
export declare const useChatWithAgent: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof chatWithAgent>>, TError, {
        id: number;
        data: BodyType<AgentChatInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof chatWithAgent>>, TError, {
    id: number;
    data: BodyType<AgentChatInput>;
}, TContext>;
export {};
//# sourceMappingURL=api.d.ts.map