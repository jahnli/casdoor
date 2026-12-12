// Copyright 2026 The Casdoor Authors. All Rights Reserved.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//      http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

package controllers

import (
	"github.com/casdoor/casdoor/object"
	"github.com/casdoor/casdoor/util"
)

func (c *ApiController) allowContactPendingApi(path string) bool {
	switch path {
	case "/api/get-user", "/api/verify-code":
		return true
	case "/api/update-user", "/api/reset-email-or-phone", "/api/check-user-merge", "/api/merge-user":
		return c.IsGlobalAdmin()
	}
	return false
}

// Only confirm the signed-in user's existing contact. Profile changes stay admin-only.
func (c *ApiController) verifySigninContact(destType, code string) {
	user, ok := c.RequireSignedInUser()
	if !ok {
		return
	}
	if !c.isContactPending() || user.GetId() != c.GetSession("username") {
		c.ResponseError(c.T("auth:Unauthorized operation"))
		return
	}

	var dest string
	switch destType {
	case object.VerifyTypeEmail:
		dest = user.Email
	case object.VerifyTypePhone:
		dest, ok = util.GetE164Number(user.Phone, user.GetCountryCode(""))
		if !ok {
			c.ResponseError(c.T("general:Invalid parameter"))
			return
		}
	default:
		c.ResponseError(c.T("verification:Unknown type"))
		return
	}
	if dest == "" || code == "" {
		c.ResponseError(c.T("general:Missing parameter"))
		return
	}
	ip := util.GetClientIpFromRequest(c.Ctx.Request)
	err := object.CheckVerifyCodeWithLimitAndIp(user.Owner, user, ip, dest, code, c.GetAcceptLanguage())
	if err == nil {
		err = object.DisableVerificationCode(user.Owner, user, dest)
	}
	if err == nil {
		err = markContactVerified(user, destType)
	}
	if err != nil {
		c.ResponseError(err.Error())
		return
	}
	c.ResponseOk()
}

// setSigninProvider remembers the third-party provider of this sign-in, the contact that the application requires for it
// is checked before any code or token is issued in this session
func (c *ApiController) setSigninProvider(user *object.User, providerName string) {
	if providerName == "" {
		c.DelSession(object.SessionSigninProvider)
		return
	}
	c.SetSession(object.SessionSigninProvider, user.GetId()+"|"+providerName)
}

func (c *ApiController) getRequiredContact(application *object.Application, user *object.User) string {
	return application.GetRequiredContact(c.getSigninProviderName(user), user)
}

func (c *ApiController) isContactPending() bool {
	pendingUserId, _ := c.GetSession(object.SessionContactPending).(string)
	if pendingUserId == "" {
		return false
	}
	sessionUserId, _ := c.GetSession("username").(string)
	return pendingUserId == sessionUserId
}

// checkRequiredContact is for the APIs other than the sign-in that issue a credential to an application
func (c *ApiController) checkRequiredContact(application *object.Application, user *object.User) bool {
	if c.getRequiredContact(application, user) != "" {
		c.ResponseError(c.T("auth:Unauthorized operation"))
		return false
	}
	return true
}

// getSigninProviderName returns the third-party provider the user signed in with in this session
func (c *ApiController) getSigninProviderName(user *object.User) string {
	return object.GetSessionSigninProvider(c.GetSession(object.SessionSigninProvider), user.GetId())
}
