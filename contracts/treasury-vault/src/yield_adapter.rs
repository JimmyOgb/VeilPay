use soroban_sdk::{
    auth::{ContractContext, InvokerContractAuthEntry, SubContractInvocation},
    contractclient, contracttype, symbol_short, vec, Address, Env, IntoVal, Symbol, Val, Vec,
};

/// Request struct matching Blend Capital v2 Pool `submit` ABI.
///
/// `request_type`:
/// - `0`: Supply (deposit plain SEP-41 asset into Blend lending reserve)
/// - `1`: Withdraw (redeem plain SEP-41 asset + accrued yield from Blend reserve)
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct BlendRequest {
    pub address: Address,
    pub amount: i128,
    pub request_type: u32,
}

/// Minimal Blend v2 Pool client interface for `submit`.
#[contractclient(name = "BlendPoolClient")]
pub trait BlendPoolInterface {
    fn submit(
        e: Env,
        from: Address,
        spender: Address,
        to: Address,
        requests: Vec<BlendRequest>,
    ) -> Val;
}

/// Abstraction for routing idle plain SEP-41 treasury float to an on-chain yield venue.
pub trait YieldAdapter {
    fn supply(e: &Env, pool: &Address, asset: &Address, amount: i128);
    fn withdraw(e: &Env, pool: &Address, asset: &Address, amount: i128);
    fn label(e: &Env) -> Symbol;
}

/// Live Blend Capital v2 Pool adapter (`request_type = 0` Supply / `1` Withdraw).
pub struct BlendV2YieldAdapter;

impl YieldAdapter for BlendV2YieldAdapter {
    fn supply(e: &Env, pool: &Address, asset: &Address, amount: i128) {
        let vault = e.current_contract_address();

        // Authorize the underlying SEP-41 transfer from this vault to the Blend pool.
        e.authorize_as_current_contract(vec![
            e,
            InvokerContractAuthEntry::Contract(SubContractInvocation {
                context: ContractContext {
                    contract: asset.clone(),
                    fn_name: symbol_short!("transfer"),
                    args: (vault.clone(), pool.clone(), amount).into_val(e),
                },
                sub_invocations: vec![e],
            }),
        ]);

        let requests = vec![
            e,
            BlendRequest {
                address: asset.clone(),
                amount,
                request_type: 0, // Supply
            },
        ];

        let client = BlendPoolClient::new(e, pool);
        client.submit(&vault, &vault, &vault, &requests);
    }

    fn withdraw(e: &Env, pool: &Address, asset: &Address, amount: i128) {
        let vault = e.current_contract_address();

        let requests = vec![
            e,
            BlendRequest {
                address: asset.clone(),
                amount,
                request_type: 1, // Withdraw
            },
        ];

        let client = BlendPoolClient::new(e, pool);
        client.submit(&vault, &vault, &vault, &requests);
    }

    fn label(_e: &Env) -> Symbol {
        symbol_short!("blend_v2")
    }
}
