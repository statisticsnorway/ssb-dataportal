
# DataProductPageResponse


## Properties

Name | Type
------------ | -------------
`data_products` | [Array&lt;DataProductDTO&gt;](DataProductDTO.md)
`total_data_products` | number
`page` | number
`page_size` | number
`has_next` | boolean

## Example

```typescript
import type { DataProductPageResponse } from ''

// TODO: Update the object below with actual values
const example = {
  "data_products": null,
  "total_data_products": null,
  "page": null,
  "page_size": null,
  "has_next": null,
} satisfies DataProductPageResponse

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as DataProductPageResponse
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


