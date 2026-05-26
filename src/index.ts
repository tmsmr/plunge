import { parseMermaidFlowchart } from './mermaid-parser.js';
import { Viewer } from './viewer.js';
import type { Diagram, Layer } from './types.js';

const DEFAULT_SOURCE = `flowchart TB
  %% @layer "Swagger Petstore"
  %% @details Clients "React web and Flutter mobile apps."
  %% @details Gateway "Kong Gateway with OpenAPI validation, rate limiting, and JWT auth."
  %% @details Services "Domain services: Pet, Store, and User management."
  %% @details Auth "OAuth 2.0 with JWT tokens and API key support."
  %% @details Storage "PostgreSQL primary, Redis cache, Elasticsearch search, S3 image store."

  classDef pastelBlue fill:#e3f2fd,stroke:#1976d2
  classDef pastelMint fill:#e8f5e9,stroke:#43a047
  classDef pastelPeach fill:#fff3e0,stroke:#f57c00
  classDef pastelPink fill:#fce4ec,stroke:#d81b60
  classDef pastelPurple fill:#f3e5f5,stroke:#8e24aa

  Clients[Clients]
  Gateway{API Gateway}
  Services[Domain Services]
  Auth[(Auth Service)]
  Storage[(Storage)]

  class Clients pastelMint
  class Gateway pastelBlue
  class Services pastelMint

  Clients --"HTTP/2"--> Gateway
  Gateway ==> Auth
  Gateway --> Services

  Services --> Storage
  Auth -.-> Storage

  flowchart LR
    %% @layer "Clients"
    %% @parent Clients
    %% @details Router "React Router with lazy-loaded routes for Pets, Store, and User profiles."
    %% @details Zustand "Global state for cart, auth tokens, and pet filters."

    WebApp[Web App]
    MobileApp{{Mobile App}}
    Router[App Router]
    Layout[Page Layout]
    PetList[Pet Browser]
    PetDetail[Pet Detail]
    Cart[Shopping Cart]
    Zustand[(Zustand Store)]
    TanStack[[TanStack Query]]

    class Router pastelBlue
    class PetList pastelPeach
    class PetDetail pastelPeach
    class Cart pastelPink
    class Zustand pastelBlue
    class TanStack pastelMint

    WebApp --> Router
    MobileApp --> Router
    Router --> Layout
    Layout --> PetList
    Layout --> PetDetail
    Layout --> Cart
    PetList --> TanStack
    PetDetail --> TanStack
    TanStack --"sync"--> Zustand

  flowchart TB
    %% @layer "Gateway Internals"
    %% @parent Gateway
    %% @details RateLimiter "Token bucket per tenant. 1000 req/min burst."
    %% @details AuthMiddleware "JWT validation with JWKS rotation."

    RateLimiter[Rate Limiter]
    Router[Route Matcher]
    AuthMiddleware[Auth Middleware]
    Transformer[Request Transformer]
    LoadBalancer{Load Balancer}

    class AuthMiddleware pastelPeach
    class LoadBalancer pastelBlue

    RateLimiter --> Router
    Router --> AuthMiddleware
    AuthMiddleware --"enrich"--> Transformer
    Transformer --> LoadBalancer

  flowchart TB
    %% @layer "Domain Services"
    %% @parent Services
    %% @details PetService "CRUD for pets, findByStatus, image uploads."
    %% @details StoreService "Order placement and inventory tracking."
    %% @details UserService "Registration, login, logout, profile."

    PetService[Pet Service]
    StoreService[Store Service]
    UserService[User Service]

    class PetService pastelBlue
    class StoreService pastelPurple

    PetService --"calls"--> StoreService
    UserService -.-> PetService

  flowchart TB
    %% @layer "Pet Service"
    %% @parent PetService
    %% @details Validator "Ensures pet name, category, and tags are valid."
    %% @details UploadHandler "Multipart image upload resized to 3 variants."

    Controller[REST Controller]
    Validator{Validator}
    PetRepo[Pet Repository]
    ImageRepo[Image Repository]
    SearchClient[Search Client]
    CacheClient[Cache Client]

    class Controller pastelBlue
    class Validator pastelPeach
    class SearchClient pastelPurple

    Controller --"POST /pets"--> Validator
    Validator --> PetRepo
    Validator --> ImageRepo
    PetRepo --> SearchClient
    PetRepo --> CacheClient

  flowchart TB
    %% @layer "Store Service"
    %% @parent StoreService
    %% @details Inventory "Tracks available, pending, and sold counts per pet."
    %% @details OrderValidator "Checks stock before confirming an order."

    StoreCtrl[REST Controller]
    OrderValidator{Order Validator}
    Inventory[(Inventory)]
    OrderRepo[Order Repository]
    PaymentProxy[Payment Proxy]

    class StoreCtrl pastelBlue
    class Inventory pastelPurple
    class PaymentProxy pastelPink

    StoreCtrl --> OrderValidator
    OrderValidator --> Inventory
    OrderValidator --> OrderRepo
    OrderValidator -.->|"charge"| PaymentProxy

  flowchart TB
    %% @layer "User Service"
    %% @parent UserService
    %% @details PasswordHasher "Argon2id with configurable memory and iterations."

    UserCtrl[REST Controller]
    PasswordHasher[[Hasher]]
    UserRepo[User Repository]
    SessionStore[(Session Store)]

    class UserCtrl pastelBlue
    class SessionStore pastelPurple

    UserCtrl --"hash"--> PasswordHasher
    PasswordHasher --> UserRepo
    UserRepo --> SessionStore

  flowchart TB
    %% @layer "Auth Service"
    %% @parent Auth
    %% @details TokenIssuer "JWT access tokens with 15-minute expiry."
    %% @details JWKS "Public key rotation every 24 hours."

    LoginHandler[Login Handler]
    TokenIssuer[Token Issuer]
    JWKS[(JWKS Store)]
    ApiKeyValidator{API Key Check}

    class TokenIssuer pastelPink
    class ApiKeyValidator pastelMint

    LoginHandler --> TokenIssuer
    TokenIssuer --"sign"--> JWKS
    ApiKeyValidator --> JWKS

  flowchart TB
    %% @layer "Data Platform"
    %% @parent Storage
    %% @details PrimaryDB "PostgreSQL 16. Three schemas: pets, store, users."
    %% @details Cache "Redis. Hot pet lists and user sessions with TTL."
    %% @details Search "Elasticsearch. Fuzzy search on pet name, category, and tags."
    %% @details BlobStore "S3. Pet images with CloudFront CDN."

    PrimaryDB[(PostgreSQL)]
    Cache[(Redis)]
    Search[(Elasticsearch)]
    BlobStore[(S3 Images)]

    class PrimaryDB pastelBlue
    class Cache pastelPink

    PrimaryDB --"invalidate"--> Cache
    PrimaryDB --> Search
    Cache -.-> PrimaryDB
    Search -.-> PrimaryDB

  flowchart TB
    %% @layer "Pet Domain"
    %% @parent PetRepo

    PetAggregate[Pet Aggregate]
    CategoryValue[Category VO]
    TagValue[Tag VO]
    PhotoValue[Photo URL VO]

    class PetAggregate pastelBlue
    class TagValue pastelPeach

    PetAggregate --"has"--> CategoryValue
    PetAggregate --> TagValue
    PetAggregate --> PhotoValue

  flowchart TB
    %% @layer "Order Flow"
    %% @parent OrderRepo

    OrderAggregate[Order Aggregate]
    StatusValue[Status VO]
    QuantityValue[Quantity VO]
    ShipDateValue[Ship Date VO]

    class OrderAggregate pastelPeach
    class StatusValue pastelPink

    OrderAggregate --"tracks"--> StatusValue
    OrderAggregate --> QuantityValue
    OrderAggregate --> ShipDateValue`;


function main(): void {
  const textarea = document.getElementById('source') as HTMLTextAreaElement;
  const renderBtn = document.getElementById('render') as HTMLButtonElement;
  const diagramContainer = document.getElementById('diagram') as HTMLDivElement;
  const statusEl = document.getElementById('status') as HTMLDivElement;

  textarea.value = DEFAULT_SOURCE;

  let viewer: Viewer | null = null;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let isRendering = false;

  function updateStatus(diagram: Diagram | null, error?: string): void {
    if (error) {
      statusEl.textContent = error;
      statusEl.classList.add('error');
      return;
    }
    statusEl.classList.remove('error');
    if (!diagram) {
      statusEl.textContent = '';
      return;
    }

    const root = diagram.root;
    const layerCount = countLayers(root);
    statusEl.textContent = `${root.nodes.length} nodes, ${root.edges.length} edges, ${layerCount} layer${layerCount === 1 ? '' : 's'}`;
  }

  function countLayers(layer: Layer): number {
    let count = 1;
    for (const child of Object.values(layer.children)) {
      count += countLayers(child);
    }
    return count;
  }

  async function doRender(): Promise<void> {
    if (isRendering) return;
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    isRendering = true;
    try {
      const diagram = await parseMermaidFlowchart(textarea.value);
      viewer?.destroy();
      diagramContainer.innerHTML = '';
      viewer = new Viewer(diagramContainer, diagram);
      updateStatus(diagram);
    } catch (err) {
      viewer?.destroy();
      diagramContainer.innerHTML = '';
      viewer = null;
      const message = err instanceof Error ? err.message : String(err);
      updateStatus(null, `Error: ${message}`);
    } finally {
      isRendering = false;
    }
  }

  function scheduleRender(): void {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }
    debounceTimer = setTimeout(() => {
      doRender();
      debounceTimer = null;
    }, 500);
  }

  textarea.addEventListener('input', scheduleRender);
  renderBtn.addEventListener('click', doRender);
  doRender();
}

document.addEventListener('DOMContentLoaded', main);
