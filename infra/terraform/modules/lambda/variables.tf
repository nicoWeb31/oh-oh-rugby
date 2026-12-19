variable "env" {
  description = "Deployment environment (dev or prod)"
  type        = string
}

variable "dynamodb_table_arn" {
  type = string
}

variable "dynamodb_table_name" {
  type = string
}

variable "admin_code" {
  description = "Shared code required to record match results (ADMIN_CODE). Empty disables result entry."
  type        = string
  sensitive   = true
  default     = ""
}

variable "node_runtime" {
  description = "Lambda Node.js runtime identifier"
  type        = string
  default     = "nodejs22.x"
}

variable "memory_size" {
  type    = number
  default = 256
}

variable "timeout" {
  type    = number
  default = 10
}
