package com.company.application.hr.web;

import java.util.List;

public record ProvisionUserRequest(List<String> roleCodes) {
}
