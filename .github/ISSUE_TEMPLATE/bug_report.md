name: Bug report

description: Something is broken or behaves unexpectedly
labels: bug
body:
  - type: markdown
    attributes:
      value: Thanks for the report. Please include steps to reproduce and what you expected instead.
  - type: textarea
    id: what-happened
    attributes:
      label: What happened?
      description: What did you see? Include console errors, failed requests, or screenshots if relevant.
    validations:
      required: true
  - type: textarea
    id: steps
    attributes:
      label: Steps to reproduce
      placeholder: |
        1. Go to /live
        2. Trigger the outage scenario
        3. ...
    validations:
      required: true
  - type: input
    id: route
    attributes:
      label: Route / page
      placeholder: e.g. /traces, /live, /quality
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
    validations:
      required: true
  - type: textarea
    id: logs
    attributes:
      label: Relevant logs or network output
      render: shell