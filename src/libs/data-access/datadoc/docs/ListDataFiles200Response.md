
# ListDataFiles200Response


## Properties

Name | Type
------------ | -------------
`data_files` | [Array&lt;DaplaDataFileDTO&gt;](DaplaDataFileDTO.md)
`total_data_files` | number
`page` | number
`page_size` | number
`has_next` | boolean
`file_path` | string
`file_name` | string
`storage_location_name` | string
`file_type` | [FileType](FileType.md)
`data_last_modified_at` | Date
`file_last_scanned_at` | Date
`checksum` | string
`file_size` | number
`short_description` | string
`product_type` | [DataProductType](DataProductType.md)
`product_short_name` | string
`storage_category` | [StorageCategory](StorageCategory.md)
`assessment` | [Assessment](Assessment.md)
`dataset_state` | [DatasetState](DatasetState.md)
`data_file_version` | number
`contains_data_from` | Date
`contains_data_until` | Date
`period_type` | [PeriodFormat](PeriodFormat.md)
`owner` | string
`naming_standard_violations` | Array&lt;string&gt;

## Example

```typescript
import type { ListDataFiles200Response } from ''

// TODO: Update the object below with actual values
const example = {
  "data_files": null,
  "total_data_files": null,
  "page": null,
  "page_size": null,
  "has_next": null,
  "file_path": null,
  "file_name": null,
  "storage_location_name": null,
  "file_type": null,
  "data_last_modified_at": null,
  "file_last_scanned_at": null,
  "checksum": null,
  "file_size": null,
  "short_description": null,
  "product_type": null,
  "product_short_name": null,
  "storage_category": null,
  "assessment": null,
  "dataset_state": null,
  "data_file_version": null,
  "contains_data_from": null,
  "contains_data_until": null,
  "period_type": null,
  "owner": null,
  "naming_standard_violations": null,
} satisfies ListDataFiles200Response

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as ListDataFiles200Response
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


