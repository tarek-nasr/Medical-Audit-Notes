/*!
 * Copyright (C) Microsoft Corporation. All rights reserved.
 * This file is auto-generated. Do not modify it manually.
 * Changes to this file may be overwritten.
 */

export const dataSourcesInfo = {
  "businessunits": {
    "tableId": "",
    "version": "",
    "primaryKey": "businessunitid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "commondataserviceforapps": {
    "tableId": "",
    "version": "",
    "primaryKey": "",
    "dataSourceType": "Connector",
    "apis": {
      "SubscribeWebhookTrigger": {
        "path": "/{connectionId}/api/data/v9.1/callbackregistrations",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "Consistency",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "subscriptionRequest",
            "in": "body",
            "required": true,
            "type": "object"
          },
          {
            "name": "catalog",
            "in": "header",
            "required": false,
            "type": "string"
          },
          {
            "name": "category",
            "in": "header",
            "required": false,
            "type": "string"
          }
        ],
        "responseInfo": {
          "204": {
            "type": "void"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "ListRecords": {
        "path": "/{connectionId}/api/data/v9.1/{entityName}",
        "method": "GET",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "prefer",
            "in": "header",
            "required": false,
            "type": "string"
          },
          {
            "name": "accept",
            "in": "header",
            "required": false,
            "type": "string"
          },
          {
            "name": "x-ms-odata-metadata-full",
            "in": "header",
            "required": false,
            "type": "boolean"
          },
          {
            "name": "$select",
            "in": "query",
            "required": false,
            "type": "string"
          },
          {
            "name": "$filter",
            "in": "query",
            "required": false,
            "type": "string"
          },
          {
            "name": "$orderby",
            "in": "query",
            "required": false,
            "type": "string"
          },
          {
            "name": "$expand",
            "in": "query",
            "required": false,
            "type": "string"
          },
          {
            "name": "fetchXml",
            "in": "query",
            "required": false,
            "type": "string"
          },
          {
            "name": "$top",
            "in": "query",
            "required": false,
            "type": "integer",
            "format": "int32"
          },
          {
            "name": "$skiptoken",
            "in": "query",
            "required": false,
            "type": "string"
          },
          {
            "name": "partitionId",
            "in": "query",
            "required": false,
            "type": "string"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "CreateRecord": {
        "path": "/{connectionId}/api/data/v9.1/{entityName}",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "prefer",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "accept",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "item",
            "in": "body",
            "required": true,
            "type": "object"
          },
          {
            "name": "x-ms-odata-metadata-full",
            "in": "header",
            "required": false,
            "type": "boolean"
          }
        ],
        "responseInfo": {
          "201": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "ListRecordsWithOrganization": {
        "path": "/{connectionId}/api/data/v9.1.0/{entityName}",
        "method": "GET",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "organization",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "prefer",
            "in": "header",
            "required": false,
            "type": "string"
          },
          {
            "name": "accept",
            "in": "header",
            "required": false,
            "type": "string"
          },
          {
            "name": "x-ms-odata-metadata-full",
            "in": "header",
            "required": false,
            "type": "boolean"
          },
          {
            "name": "MSCRM.IncludeMipSensitivityLabel",
            "in": "header",
            "required": false,
            "type": "boolean"
          },
          {
            "name": "$select",
            "in": "query",
            "required": false,
            "type": "string"
          },
          {
            "name": "$filter",
            "in": "query",
            "required": false,
            "type": "string"
          },
          {
            "name": "$orderby",
            "in": "query",
            "required": false,
            "type": "string"
          },
          {
            "name": "$expand",
            "in": "query",
            "required": false,
            "type": "string"
          },
          {
            "name": "fetchXml",
            "in": "query",
            "required": false,
            "type": "string"
          },
          {
            "name": "$top",
            "in": "query",
            "required": false,
            "type": "integer",
            "format": "int32"
          },
          {
            "name": "$skiptoken",
            "in": "query",
            "required": false,
            "type": "string"
          },
          {
            "name": "partitionId",
            "in": "query",
            "required": false,
            "type": "string"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "CreateRecordWithOrganization": {
        "path": "/{connectionId}/api/data/v9.1.0/{entityName}",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "prefer",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "accept",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "organization",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "item",
            "in": "body",
            "required": true,
            "type": "object"
          },
          {
            "name": "x-ms-odata-metadata-full",
            "in": "header",
            "required": false,
            "type": "boolean"
          }
        ],
        "responseInfo": {
          "201": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "GetItem": {
        "path": "/{connectionId}/api/data/v9.1/{entityName}({recordId})",
        "method": "GET",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "prefer",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "accept",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "recordId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "x-ms-odata-metadata-full",
            "in": "header",
            "required": false,
            "type": "boolean"
          },
          {
            "name": "$select",
            "in": "query",
            "required": false,
            "type": "string"
          },
          {
            "name": "$expand",
            "in": "query",
            "required": false,
            "type": "string"
          },
          {
            "name": "partitionId",
            "in": "query",
            "required": false,
            "type": "string"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "DeleteRecord": {
        "path": "/{connectionId}/api/data/v9.1/{entityName}({recordId})",
        "method": "DELETE",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "recordId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "partitionId",
            "in": "query",
            "required": false,
            "type": "string"
          }
        ],
        "responseInfo": {
          "204": {
            "type": "void"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "UpdateRecord": {
        "path": "/{connectionId}/api/data/v9.1/{entityName}({recordId})",
        "method": "PATCH",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "prefer",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "accept",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "recordId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "item",
            "in": "body",
            "required": true,
            "type": "object"
          },
          {
            "name": "x-ms-odata-metadata-full",
            "in": "header",
            "required": false,
            "type": "boolean"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "UpdateOnlyRecord": {
        "path": "/{connectionId}/api/data/v9.2/{entityName}({recordId})",
        "method": "PATCH",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "prefer",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "accept",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "If-Match",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "recordId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "item",
            "in": "body",
            "required": true,
            "type": "object"
          },
          {
            "name": "x-ms-odata-metadata-full",
            "in": "header",
            "required": false,
            "type": "boolean"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "GetItemWithOrganization": {
        "path": "/{connectionId}/api/data/v9.1.0/{entityName}({recordId})",
        "method": "GET",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "prefer",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "accept",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "organization",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "recordId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "x-ms-odata-metadata-full",
            "in": "header",
            "required": false,
            "type": "boolean"
          },
          {
            "name": "MSCRM.IncludeMipSensitivityLabel",
            "in": "header",
            "required": false,
            "type": "boolean"
          },
          {
            "name": "$select",
            "in": "query",
            "required": false,
            "type": "string"
          },
          {
            "name": "$expand",
            "in": "query",
            "required": false,
            "type": "string"
          },
          {
            "name": "partitionId",
            "in": "query",
            "required": false,
            "type": "string"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "DeleteRecordWithOrganization": {
        "path": "/{connectionId}/api/data/v9.1.0/{entityName}({recordId})",
        "method": "DELETE",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "organization",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "recordId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "partitionId",
            "in": "query",
            "required": false,
            "type": "string"
          }
        ],
        "responseInfo": {
          "204": {
            "type": "void"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "UpdateRecordWithOrganization": {
        "path": "/{connectionId}/api/data/v9.1.0/{entityName}({recordId})",
        "method": "PATCH",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "prefer",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "accept",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "organization",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "recordId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "item",
            "in": "body",
            "required": true,
            "type": "object"
          },
          {
            "name": "x-ms-odata-metadata-full",
            "in": "header",
            "required": false,
            "type": "boolean"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "UpdateOnlyRecordWithOrganization": {
        "path": "/{connectionId}/api/data/v9.2.0/{entityName}({recordId})",
        "method": "PATCH",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "prefer",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "accept",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "If-Match",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "organization",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "recordId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "item",
            "in": "body",
            "required": true,
            "type": "object"
          },
          {
            "name": "x-ms-odata-metadata-full",
            "in": "header",
            "required": false,
            "type": "boolean"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "AssociateEntities": {
        "path": "/{connectionId}/api/data/v9.1/{entityName}({recordId})/{associationEntityRelationship}/$ref",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "recordId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "associationEntityRelationship",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "item",
            "in": "body",
            "required": true,
            "type": "object"
          }
        ],
        "responseInfo": {
          "204": {
            "type": "void"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "DisassociateEntities": {
        "path": "/{connectionId}/api/data/v9.1/{entityName}({recordId})/{associationEntityRelationship}/$ref",
        "method": "DELETE",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "recordId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "associationEntityRelationship",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "$id",
            "in": "query",
            "required": true,
            "type": "string"
          }
        ],
        "responseInfo": {
          "204": {
            "type": "void"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "AssociateEntitiesWithOrganization": {
        "path": "/{connectionId}/api/data/v9.1.0/{entityName}({recordId})/{associationEntityRelationship}/$ref",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "organization",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "recordId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "associationEntityRelationship",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "item",
            "in": "body",
            "required": true,
            "type": "object"
          }
        ],
        "responseInfo": {
          "204": {
            "type": "void"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "DisassociateEntitiesWithOrganization": {
        "path": "/{connectionId}/api/data/v9.1.0/{entityName}({recordId})/{associationEntityRelationship}/$ref",
        "method": "DELETE",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "organization",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "recordId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "associationEntityRelationship",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "$id",
            "in": "query",
            "required": true,
            "type": "string"
          }
        ],
        "responseInfo": {
          "204": {
            "type": "void"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "PerformUnboundAction": {
        "path": "/{connectionId}/flow/api/data/v9.1/{actionName}",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "actionName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "item",
            "in": "body",
            "required": false,
            "type": "object"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "PerformUnboundActionWithOrganization": {
        "path": "/{connectionId}/flow/api/data/v9.1.0/{actionName}",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "organization",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "actionName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "item",
            "in": "body",
            "required": false,
            "type": "object"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "PerformBoundAction": {
        "path": "/{connectionId}/api/data/v9.1/{entityName}({recordId})/{actionName}",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "actionName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "recordId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "item",
            "in": "body",
            "required": false,
            "type": "object"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "PerformBoundActionWithOrganization": {
        "path": "/{connectionId}/api/data/v9.1.0/{entityName}({recordId})/{actionName}",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "organization",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "actionName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "recordId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "item",
            "in": "body",
            "required": false,
            "type": "object"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "ExecuteChangeset": {
        "path": "/{connectionId}/api/data/v9.1/$batch",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "void"
          }
        }
      },
      "UpdateEntityFileImageFieldContent": {
        "path": "/{connectionId}/api/data/v9.1/{entityName}({recordId})/{fileImageFieldName}",
        "method": "PUT",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "content-type",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "recordId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "fileImageFieldName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "item",
            "in": "body",
            "required": true,
            "type": "string",
            "format": "binary"
          },
          {
            "name": "x-ms-file-name",
            "in": "query",
            "required": true,
            "type": "string"
          }
        ],
        "responseInfo": {
          "204": {
            "type": "void"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "UpdateEntityFileImageFieldContentWithOrganization": {
        "path": "/{connectionId}/api/data/v9.1.0/{entityName}({recordId})/{fileImageFieldName}",
        "method": "PUT",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "content-type",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "organization",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "recordId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "fileImageFieldName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "item",
            "in": "body",
            "required": true,
            "type": "string",
            "format": "binary"
          },
          {
            "name": "x-ms-file-name",
            "in": "query",
            "required": true,
            "type": "string"
          }
        ],
        "responseInfo": {
          "204": {
            "type": "void"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "GetEntityFileImageFieldContent": {
        "path": "/{connectionId}/api/data/v9.1/{entityName}({recordId})/{fileImageFieldName}/$value",
        "method": "GET",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "Range",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "recordId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "fileImageFieldName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "size",
            "in": "query",
            "required": false,
            "type": "string"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "string",
            "format": "binary"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "GetEntityFileImageFieldContentWithOrganization": {
        "path": "/{connectionId}/api/data/v9.1.0/{entityName}({recordId})/{fileImageFieldName}/$value",
        "method": "GET",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "Range",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "organization",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "recordId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "fileImageFieldName",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "size",
            "in": "query",
            "required": false,
            "type": "string"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "string",
            "format": "binary"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "GetRelevantRows": {
        "path": "/{connectionId}/api/search/v1.0/query",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "SearchRequest",
            "in": "body",
            "required": true,
            "type": "object"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "BusinessEventsTrigger": {
        "path": "/{connectionId}/api/data/v9.2/callbackregistrations",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "Consistency",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "catalog",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "category",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "subscriptionRequest",
            "in": "body",
            "required": true,
            "type": "object"
          }
        ],
        "responseInfo": {
          "204": {
            "type": "void"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "PerformBackgroundOperation": {
        "path": "/{connectionId}/api/data/v9.2/{actionName}",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "item",
            "in": "body",
            "required": true,
            "type": "object"
          },
          {
            "name": "Consistency",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "x-ms-dyn-callback-url",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "catalog",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "category",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "entityName",
            "in": "header",
            "required": true,
            "type": "string"
          },
          {
            "name": "actionName",
            "in": "path",
            "required": true,
            "type": "string"
          }
        ],
        "responseInfo": {
          "202": {
            "type": "object"
          },
          "204": {
            "type": "void"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "InvokeMCP": {
        "path": "/{connectionId}/api/mcp",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "Mcp-Session-Id",
            "in": "header",
            "required": false,
            "type": "string"
          },
          {
            "name": "queryRequest",
            "in": "body",
            "required": false,
            "type": "object"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "void"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "InvokeMCPPreview": {
        "path": "/{connectionId}/api/mcp_preview",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "Mcp-Session-Id",
            "in": "header",
            "required": false,
            "type": "string"
          },
          {
            "name": "queryRequest",
            "in": "body",
            "required": false,
            "type": "object"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "void"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "mcp_SalesMCPServer": {
        "path": "/{connectionId}/mcp/SalesMCPServer",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "queryRequest",
            "in": "body",
            "required": false,
            "type": "object"
          },
          {
            "name": "sessionId",
            "in": "query",
            "required": false,
            "type": "string"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "mcp_ServiceMCPServer": {
        "path": "/{connectionId}/mcp/ServiceMCPServer",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "queryRequest",
            "in": "body",
            "required": false,
            "type": "object"
          },
          {
            "name": "sessionId",
            "in": "query",
            "required": false,
            "type": "string"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "mcp_ERPMCPServer": {
        "path": "/{connectionId}/mcp/ERPMCPServer",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "queryRequest",
            "in": "body",
            "required": false,
            "type": "object"
          },
          {
            "name": "sessionId",
            "in": "query",
            "required": false,
            "type": "string"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "mcp_DataverseMCPServer": {
        "path": "/{connectionId}/mcp/DataverseMCPServer",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "queryRequest",
            "in": "body",
            "required": false,
            "type": "object"
          },
          {
            "name": "sessionId",
            "in": "query",
            "required": false,
            "type": "string"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "mcp_ContactCenterMCPServer": {
        "path": "/{connectionId}/mcp/ContactCenterMCPServer",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "queryRequest",
            "in": "body",
            "required": false,
            "type": "object"
          },
          {
            "name": "sessionId",
            "in": "query",
            "required": false,
            "type": "string"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      },
      "mcp_ConversationOrchestratorMCPServer": {
        "path": "/{connectionId}/mcp/ConversationOrchestratorMCPServer",
        "method": "POST",
        "parameters": [
          {
            "name": "connectionId",
            "in": "path",
            "required": true,
            "type": "string"
          },
          {
            "name": "queryRequest",
            "in": "body",
            "required": false,
            "type": "object"
          },
          {
            "name": "sessionId",
            "in": "query",
            "required": false,
            "type": "string"
          }
        ],
        "responseInfo": {
          "200": {
            "type": "object"
          },
          "default": {
            "type": "void"
          }
        }
      }
    }
  },
  "cpg_clinicalfindings": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_clinicalfindingid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_cmpksas": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_cmpksaid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_coes": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_coeid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_doctormappings": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_doctormappingid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_egy_clvdentals": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_egy_clvdentalid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_egy_clvs": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_egy_clvid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_egy_cmps": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_egy_cmpid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_egy_dentalauditnoteses": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_egy_dentalauditnotesid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_egy_dentallostopportunities": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_egy_dentallostopportunityid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_egy_ermedicalauditnotes": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_egy_ermedicalauditnoteid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_egy_ipdmedicalaudits": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_egy_ipdmedicalauditid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_egy_lostopportunities": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_egy_lostopportunityid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_egy_medicationauditnotes": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_egy_medicationauditnoteid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_egy_ttp_dentals": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_egy_ttp_dentalid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_inappropriateconsultations": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_inappropriateconsultationid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_inappropriateinvestigations": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_inappropriateinvestigationid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_inappropriatemedications": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_inappropriatemedicationid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_inappropriateprocedures": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_inappropriateprocedureid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_ksa_clvdentals": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_ksa_clvdentalid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_ksa_dentalauditnoteses": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_ksa_dentalauditnotesid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_ksa_dentallostopportunities": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_ksa_dentallostopportunityid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_ksa_ermedicalauditnotes": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_ksa_ermedicalauditnoteid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_ksa_ttp_dentals": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_ksa_ttp_dentalid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_ksaclvs": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_ksaclvid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_ksalostopportunities": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_ksalostopportunityid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_medicalauditnotes": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_medicalauditnoteid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_overuses": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_overuseid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_procedures": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_procedureid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_riskfactor_egy_ermedicalaudits": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_riskfactor_egy_ermedicalauditid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_riskfactor_ksaermedicalaudits": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_riskfactor_ksaermedicalauditid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_riskfactors": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_riskfactorid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_screeningprograms": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_screeningprogramid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_ttpfup_egyermedicalaudits": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_ttpfup_egyermedicalauditid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_ttpfup_ksaermedicalaudits": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_ttpfup_ksaermedicalauditid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "cpg_ttpfups": {
    "tableId": "",
    "version": "",
    "primaryKey": "cpg_ttpfupid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "crd04_specialtieses": {
    "tableId": "",
    "version": "",
    "primaryKey": "crd04_specialtiesid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "ipd_patients": {
    "tableId": "",
    "version": "",
    "primaryKey": "ipd_patientid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "ipd_visits": {
    "tableId": "",
    "version": "",
    "primaryKey": "ipd_visitid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "roles": {
    "tableId": "",
    "version": "",
    "primaryKey": "roleid",
    "dataSourceType": "Dataverse",
    "apis": {}
  },
  "systemusers": {
    "tableId": "",
    "version": "",
    "primaryKey": "systemuserid",
    "dataSourceType": "Dataverse",
    "apis": {}
  }
};
