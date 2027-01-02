import json, urllib.request
B="http://127.0.0.1:8000/api/v1"
def call(m,p,b=None,t=None):
    r=urllib.request.Request(B+p,method=m,data=json.dumps(b).encode() if b else None,headers={"Content-Type":"application/json",**({"Authorization":f"Bearer {t}"} if t else {})})
    try:
        with urllib.request.urlopen(r) as x: return x.status,json.loads(x.read() or b"null")
    except urllib.error.HTTPError as e: return e.code,json.loads(e.read() or b"{}")
s,u=call("POST","/auth/register",{"full_name":"E2E Customer","phone":"+917777700001","password":"custpass1","role":"customer"})
s,l=call("POST","/auth/login",{"identifier":"+917777700001","password":"custpass1"}); ct=l["access_token"]
s,l=call("POST","/auth/login",{"identifier":"+919888800001","password":"workerpass1"}); wt=l["access_token"]
s,d=call("GET","/workers",t=ct); print("discover",s,"total",d.get("total"),[i["display_name"] for i in d.get("items",[])])
wid=d["items"][0]["id"]
s,svcs=call("GET",f"/workers/{wid}/services"); print("pub svcs",s,[(x["service_name"],str(x["price"]),x.get("id")) for x in svcs])
wsid=svcs[0]["id"]
s,a=call("POST","/addresses",{"label":"Home","city":"Bengaluru","state":"Karnataka","pincode":"560038","locality":"Indiranagar"},ct); aid=a["id"]
s,c=call("POST","/cart/items",{"worker_service_id":wsid,"quantity":2},ct); print("cart add",s)
s,c=call("GET","/cart",t=ct); print("cart",s,"items",len(c["items"]),"total",c["total"])
s,o=call("POST","/bookings/checkout",{"cart_item_ids":[i["id"] for i in c["items"]],"address_id":aid,"payment_method":"cash","idempotency_key":"e2e-key-1"},ct)
print("checkout",s,o.get("order_number"),"bookings",len(o.get("bookings",[])))
s,o2=call("POST","/bookings/checkout",{"cart_item_ids":[i["id"] for i in c["items"]],"address_id":aid,"payment_method":"cash","idempotency_key":"e2e-key-1"},ct)
print("retry",s,o2.get("order_number"))
s,bs=call("GET","/bookings",t=wt); print("worker bookings",s,len(bs))
bid=bs[0]["id"]
s,r=call("PATCH",f"/bookings/{bid}/accept",t=wt); print("accept",s,r.get("status"))
s,r=call("PATCH",f"/bookings/{bid}/complete",t=wt); print("complete",s,r.get("status"))
s,bs2=call("GET","/bookings",t=ct); print("customer bookings",s,len(bs2),bs2[0]["status"] if bs2 else "-")
