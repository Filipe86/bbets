# Repository guidance

- Keep every maintained source-code file at or below 100 lines, including
  comments and blank lines. Split larger implementations into focused modules.
- Do not apply this limit to generated or compiled output.
- Follow MVC with the source structure `controllers/`, `services/`, and
  `repositories/`. Controllers own transport concerns, input validation,
  request mapping, and response formatting. Services contain business logic
  and must not depend on specific data sources or external API clients.
  Repositories own all persistence and external API I/O, including HTTP
  requests. Inject repository contracts into services; never construct or call
  concrete repositories from services. Keep models limited to data objects,
  not service or repository contracts.
- Keep vendor, platform, protocol, and API names out of service/controller file
  names and business symbols. Use domain terms and generic repository/service
  contracts; put integration-specific names in repository adapters. The
  application composition root may reference concrete repository adapters only
  to wire dependencies. Controllers may retain protocol identifiers only at
  the inbound transport boundary when required to validate/map the wire format.
- Add unit tests for every executable module and each class's public behavior.
  Test type-only data interfaces through their consumers rather than adding
  artificial tests. Keep branch, function, and line coverage above 90% (the
  project coverage command enforces a 91% minimum).
- Maintain `docs/architecture.md` with current MVC responsibilities, a Mermaid
  class diagram, and a Mermaid request-sequence diagram. Update the guide and
  diagrams whenever dependencies, component responsibilities, or request flow
  change; do not document intended architecture that the code does not follow.
