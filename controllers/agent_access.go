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
	"strings"

	"github.com/casdoor/casdoor/object"
)

func (c *ApiController) requireBrowserUser() (*object.User, bool) {
	scheme, _, _ := strings.Cut(c.Ctx.Request.Header.Get("Authorization"), " ")
	isDelegated := strings.EqualFold(scheme, "Bearer") || strings.EqualFold(scheme, "DPoP") || c.Ctx.Request.Header.Get("X-Casdoor-Access-Key") != "" ||
		c.Ctx.Input.Query("accessToken") != "" || c.Ctx.Input.Query("access_token") != "" ||
		c.Ctx.Input.Query("accessKey") != "" || c.Ctx.Input.Query("clientId") != ""
	if impersonating, ok := c.Ctx.Input.GetData("impersonating").(bool); ok && impersonating {
		isDelegated = true
	}
	if isDelegated {
		c.ResponseError(c.T("general:Only the user can do this in the browser, not with a token or a key"))
		return nil, false
	}

	user := c.GetCurrentUser()
	if user == nil || object.IsAppUser(user.GetId()) {
		c.ResponseError(c.T("general:Please login first"), "Please login first")
		return nil, false
	}
	return user, true
}

func (c *ApiController) GetMyCibaRequests() {
	user, ok := c.requireBrowserUser()
	if !ok {
		return
	}

	requests, err := object.GetUserCibaRequests(user.GetId(), 50)
	if err != nil {
		c.ResponseError(err.Error())
		return
	}
	for i, request := range requests {
		requests[i] = c.maskCibaRequest(request, user)
	}
	c.ResponseOk(requests)
}

func (c *ApiController) maskCibaRequest(request *object.CibaRequest, user *object.User) *object.CibaRequest {
	if request == nil || c.IsGlobalAdmin() {
		return request
	}
	profile := *request
	profile.Owner = object.CurrentOrganizationAlias
	profile.UserId = user.Name
	profile.ClientId = ""
	return &profile
}
