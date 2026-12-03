name: Feature request

description: Suggest a new capability or improvement
labels: enhancement
body:
  - type: textarea
    id: problem
    attributes:
      label: What problem does this solve?
      description: What are you trying to do that the dashboard can't do today?
    validations:
      required: true
  - type: textarea
    id: proposal
    attributes:
      label: Proposed solution
      description: Sketch the UI, API, or behavior you'd expect. Links to similar tools welcome.
    validations:
      required: true
  - type: dropdown
    id: area
    attributes:
      label: Area
      options:
        - Live feed / SSE
        - Traces table / filters
        - Trace detail
        - Quality metrics
        - Anomalies / scenarios
        - Settings
        - Accessibility
        - CI / deployment
        - Simulator / scenarios
    validations:
      required: true