import { SITE } from './docs';

const SEARCH_PARAMS = ['query', 'cuisine', 'veg_only', 'max_price', 'min_rating', 'max_eta_minutes', 'min_spice', 'max_spice', 'limit', 'open_only'];
const idParam = (about: string) => ({ name: 'id', in: 'path', required: true, description: about, schema: { type: 'string' } });

/** The REST API as OpenAPI 3.1. Inputs and answers come from the MCP tools, which run the same functions, so the two can't drift apart. */
export function openApi(tools: any[]) {
  const clean = ({ $schema, ...s }: any = {}) => s;
  const op = (tool: string, extra: object = {}) => {
    const t = tools.find((x) => x.name === tool);
    if (!t) throw new Error(`no tool ${tool}`);
    return { operationId: tool, summary: t.title, description: t.description, responses: { 200: { description: 'OK', content: { 'application/json': { schema: clean(t.outputSchema) } } }, default: { $ref: '#/components/responses/Error' } }, ...extra };
  };
  const input = (tool: string) => clean(tools.find((x) => x.name === tool)?.inputSchema);
  const body = (schema: object, required = true) => ({ requestBody: { required, content: { 'application/json': { schema } } } });
  const filters = input('search_restaurants').properties;
  const reason = { type: 'object', properties: { reason: input('cancel_order').properties.reason } };
  const Cart = tools.find((t) => t.name === 'view_cart').outputSchema;
  const plain = (operationId: string, summary: string, schema: object) => ({ operationId, summary, responses: { 200: { description: 'OK', content: { 'application/json': { schema } } }, default: { $ref: '#/components/responses/Error' } } });
  return {
    openapi: '3.1.0',
    info: { title: 'Twiggy API', version: '1.0.0', description: `Food ordering with diet, allergy and confirmation checks on the server. Demo with sample data. Docs: ${SITE}/docs` },
    servers: [{ url: `${SITE}/api/v1` }],
    security: [{ key: [] }],
    paths: {
      '/restaurants': { get: op('search_restaurants', { parameters: SEARCH_PARAMS.map((name) => { const { description, ...schema } = filters[name]; return { name, in: 'query', ...(description ? { description } : {}), schema }; }) }) },
      '/restaurants/{id}/menu': { get: op('get_menu', { parameters: [idParam('For example R001'), { name: 'include_unsafe', in: 'query', schema: { type: 'boolean' } }] }) },
      '/cart': { get: op('view_cart'), delete: plain('clear_cart', 'Empty the cart', clean(Cart)) },
      '/cart/items': { post: op('add_to_cart', body(input('add_to_cart'))) },
      '/orders/preview': { post: op('preview_order') },
      '/orders': { post: op('place_order', body(input('place_order'))), get: plain('list_orders', 'List your orders', { type: 'object', properties: { orders: { type: 'array', items: { type: 'object' } } } }) },
      '/orders/{id}': { get: op('track_order', { parameters: [idParam('Order id or code like TG-123456')] }) },
      '/orders/{id}/cancel': { post: op('cancel_order', { parameters: [idParam('Order id or code like TG-123456')], ...body(reason, false) }) },
    },
    components: {
      securitySchemes: { key: { type: 'http', scheme: 'bearer', description: `A key from ${SITE}/profile, or a test key from POST ${SITE}/api/eval/token` } },
      responses: { Error: { description: `Refused or failed. Codes: ${SITE}/docs/errors`, content: { 'application/json': { schema: { type: 'object', required: ['error'], properties: { error: { type: 'object', required: ['code', 'message'], properties: { code: { type: 'string' }, message: { type: 'string' } } } } } } } } },
    },
  };
}
