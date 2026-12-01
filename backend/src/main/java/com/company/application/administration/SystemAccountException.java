package com.company.application.administration;

import com.company.application.common.exception.ApplicationException;
import com.company.application.common.exception.ErrorCode;

public class SystemAccountException extends ApplicationException {

    public SystemAccountException(String message) {
        super(ErrorCode.FORBIDDEN, message);
    }
}
