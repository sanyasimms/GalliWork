import json, urllib.request 
B="http://127.0.0.1:8000/api/v1"
def call(m,p,b=None,t=None):
    r=urllib.request.Request(B+p,method=m,data=json.dumps(b).encode() if b is not None else None,
        headers={"Content-Type":"application/json",**({"Authorization":f"Bearer {t}"} if t else {})})
    try:
        with urllib.request.urlopen(r) as x: return x.status,json.loads(x.read() or b"null")
    except urllib.error.HTTPError as e:
        try: return e.code,json.loads(e.read() or b"{}")
        except: return e.code,{}

_,l=call("POST","/auth/login",{"identifier":"+917777700001","password":"custpass1"}); CT=l["access_token"]
_,l=call("POST","/auth/login",{"identifier":"+919888800001","password":"workerpass1"}); WT=l["access_token"]
_,l=call("POST","/auth/login",{"identifier":"+919999900001","password":"custpass1"}); CT2=l["access_token"] if "access_token" in l else None
_,l=call("POST","/auth/login",{"identifier":"+919000000001","password":"Admin@123"}); AT=l["access_token"]
print("tokens ok")

# 1. customer2 bookings list must not contain customer1's bookings
_,b1=call("GET","/bookings",t=CT); _,b2=call("GET","/bookings",t=CT2) if CT2 else (0,[])
ids1={b["id"] for b in b1}; ids2={b["id"] for b in b2}
print("2 booking isolation:", "PASS" if not (ids1 & ids2) else "FAIL", f"({len(ids1)} vs {len(ids2)})")

# 3. customer2 tries to read customer1's booking
if b1:
    bid=b1[0]["id"]; s,r=call("GET",f"/bookings/{bid}",t=CT2); print("3 cross-read booking:",s,"PASS" if s==404 else "FAIL")
    s,r=call("PATCH",f"/bookings/{bid}/cancel",t=CT2); print("4 cross-cancel:",s,"PASS" if s in (403,404) else "FAIL")

# 5. worker hits customer-only endpoints
s,r=call("GET","/addresses",t=WT); print("5 worker->addresses:",s,"(expect 403/200-empty)")
s,r=call("GET","/cart",t=WT); print("6 worker->cart:",s)

# 7. unauthenticated
s,r=call("GET","/bookings"); print("7 no-token bookings:",s,"PASS" if s==401 else "FAIL")
s,r=call("GET","/admin/stats"); print("8 no-token admin:",s,"PASS" if s==401 else "FAIL")

# 9. sensitive data: /auth/me and admin users must not leak password_hash
_,me=call("GET","/auth/me",t=CT); print("9 me keys:",sorted(me.keys()),"PASS" if "password_hash" not in me and "password" not in me else "FAIL")
_,us=call("GET","/admin/users",t=AT); print("10 admin users leak:", "FAIL" if any("password" in u for u in us) else "PASS")

# 11. bogus/expired token
s,r=call("GET","/auth/me",t="bad.token.here"); print("11 bad token:",s,"PASS" if s==401 else "FAIL")

# 12. worker tries admin user deactivate on themselves / admin self-suspend
_,wu=call("GET","/admin/users?role=worker",t=AT); wid=[u for u in wu if u["phone"]=="+919888800001"][0]["id"]
s,r=call("PATCH",f"/admin/users/{wid}/active?active=false",t=WT); print("12 worker->admin deactivate:",s,"PASS" if s==403 else "FAIL")
# admin self-suspend
_,au=call("GET","/admin/users?role=admin",t=AT); aid=au[0]["id"]
s,r=call("PATCH",f"/admin/users/{aid}/active?active=false",t=AT); print("13 admin self-suspend:",s,"PASS" if s==400 else "FAIL")

# 14. payment: customer cannot mark paid (already tested 404); worker2 n/a — only one worker.
# 15. review validation: rating 0 and 6
if b1:
    done=[b for b in b1 if b["status"]=="completed"]
    if done:
        bid=done[0]["id"]
        s,r=call("POST","/reviews",{"booking_id":bid,"rating":0},CT); print("14 rating=0:",s,"PASS" if s==422 else "FAIL")
        s,r=call("POST","/reviews",{"booking_id":bid,"rating":6},CT); print("15 rating=6:",s,"PASS" if s==422 else "FAIL")

# 16. worker cannot review (role check is implicit — reviews endpoint takes any authed user but booking ownership enforced)
_,bw=call("GET","/bookings",t=WT)
if bw:
    bid=bw[0]["id"]
    s,r=call("POST","/reviews",{"booking_id":bid,"rating":5},WT); print("16 worker reviews own booking:",s,"(expect 404 - not their customer booking)")

# 17. checkout idempotency already verified; check empty cart checkout
_,cart=call("GET","/cart",t=CT2) if CT2 else (0,{})
print("17 done")
