import './polyfills.server.mjs';
import{m as d,o as i}from"./chunk-RAMGCUWG.mjs";import{B as a,ka as _,pa as n}from"./chunk-IWAIEPJG.mjs";import{a as r}from"./chunk-R3TAX4SW.mjs";var l=i`
  query getOrganizations($is_active: Boolean) {
    getOrganizations(is_active: $is_active) {
      id
      name
      type
      is_active
      district_id
      taluka_id
      village_id
      city_id
      is_deleted
      district { id name gu_name }
      taluka { id name gu_name }
      village { id name gu_name }
      city { id name gu_name }
      image_sets {
        id set_index label max_file_size_kb aspect_ratio allowed_formats is_deleted
        candidate_usage_count total_candidate_count complete_candidate_count
      }
    }
  }
`,s=i`
  query getOrganizationsWithCandidates {
    getOrganizations(is_active: true) {
      id
      name
      type
      is_active
      district { name gu_name }
      taluka { name gu_name }
      city { name gu_name }
      image_sets {
        id set_index label
      }
      candidates {
        id
        full_name
        electoral_roll_name
        seat_name
        img_front
        img_left
        img_right
        political_party { id name }
        image_sets {
          id org_image_set_id img_front img_left img_right
          org_image_set { id set_index label }
        }
      }
    }
  }
`,m=i`
  mutation createOrganization($input: OrganizationInput!) {
    createOrganization(input: $input) {
      id
      name
    }
  }
`,g=i`
  mutation updateOrganization($input: UpdateOrganizationInput!) {
    updateOrganization(input: $input) {
      id
      name
    }
  }
`,p=i`
  mutation deleteOrganization($id: ID!) {
    deleteOrganization(id: $id)
  }
`,u=i`
  query getOrgPosterTemplates($organization_id: ID!) {
    getOrgPosterTemplates(organization_id: $organization_id) {
      id
      organization_id
      post_id
      role
      label
      sort_order
      is_active
      required_image_set_id
      required_image_set {
        id set_index label
      }
      created_at
    }
  }
`,c=i`
  mutation addOrgPosterTemplate(
    $organization_id: ID!
    $post_id: String!
    $role: String!
    $label: String
    $sort_order: Int
    $required_image_set_id: ID
  ) {
    addOrgPosterTemplate(
      organization_id: $organization_id
      post_id: $post_id
      role: $role
      label: $label
      sort_order: $sort_order
      required_image_set_id: $required_image_set_id
    ) {
      id post_id role label sort_order is_active required_image_set_id
      required_image_set { id set_index label }
    }
  }
`,O=i`
  mutation removeOrgPosterTemplate($id: ID!) {
    removeOrgPosterTemplate(id: $id)
  }
`,I=i`
  mutation updateOrgPosterTemplate($id: ID!, $label: String, $sort_order: Int, $is_active: Boolean, $required_image_set_id: ID) {
    updateOrgPosterTemplate(id: $id, label: $label, sort_order: $sort_order, is_active: $is_active, required_image_set_id: $required_image_set_id) {
      id
      label
      sort_order
      is_active
      required_image_set_id
      required_image_set { id set_index label }
    }
  }
`,T=i`
  mutation addOrganizationImageSet(
    $organization_id: ID!
    $label: String!
    $max_file_size_kb: Int
    $aspect_ratio: String
    $allowed_formats: String
  ) {
    addOrganizationImageSet(
      organization_id: $organization_id
      label: $label
      max_file_size_kb: $max_file_size_kb
      aspect_ratio: $aspect_ratio
      allowed_formats: $allowed_formats
    ) {
      id set_index label max_file_size_kb aspect_ratio allowed_formats is_deleted
      candidate_usage_count total_candidate_count complete_candidate_count
    }
  }
`,E=i`
  mutation updateOrganizationImageSet(
    $id: ID!
    $label: String
    $max_file_size_kb: Int
    $aspect_ratio: String
    $allowed_formats: String
  ) {
    updateOrganizationImageSet(
      id: $id
      label: $label
      max_file_size_kb: $max_file_size_kb
      aspect_ratio: $aspect_ratio
      allowed_formats: $allowed_formats
    ) {
      id set_index label max_file_size_kb aspect_ratio allowed_formats
      candidate_usage_count total_candidate_count complete_candidate_count
    }
  }
`,A=i`
  mutation deleteOrganizationImageSet($id: ID!) {
    deleteOrganizationImageSet(id: $id)
  }
`,S=i`
  mutation restoreOrganizationImageSet($id: ID!) {
    restoreOrganizationImageSet(id: $id) {
      id set_index label max_file_size_kb aspect_ratio allowed_formats is_deleted
      candidate_usage_count total_candidate_count complete_candidate_count
    }
  }
`,$=i`
  mutation purgeOrganizationImageSet($id: ID!) {
    purgeOrganizationImageSet(id: $id)
  }
`,z=i`
  query checkSetDeletion($set_id: ID!) {
    checkSetDeletion(set_id: $set_id) {
      can_delete
      usage_count
      candidates {
        candidate_id
        full_name
        img_front_url
        img_front
        img_left
        img_right
      }
      dependent_template_count
      dependent_templates {
        template_id
        label
        post_id
        role
      }
    }
  }
`,b=i`
  mutation uploadCandidateSetImage(
    $candidate_id: ID!
    $org_image_set_id: ID!
    $angle: ImageAngle!
    $image: Upload!
  ) {
    uploadCandidateSetImage(
      candidate_id: $candidate_id
      org_image_set_id: $org_image_set_id
      angle: $angle
      image: $image
    ) {
      id
      candidate_id
      org_image_set_id
      img_front
      img_left
      img_right
    }
  }
`;var v=(()=>{class o{constructor(e){this.apollo=e}getOrganizations(e){return this.apollo.watchQuery({query:l,variables:e!==void 0?{is_active:e}:{},fetchPolicy:"network-only"}).valueChanges.pipe(a(t=>t.data.getOrganizations))}getActiveOrganizationsWithCandidates(){return this.apollo.watchQuery({query:s,fetchPolicy:"network-only"}).valueChanges.pipe(a(e=>e.data.getOrganizations))}createOrganization(e){return this.apollo.mutate({mutation:m,variables:{input:e}}).pipe(a(t=>t.data.createOrganization))}updateOrganization(e){return this.apollo.mutate({mutation:g,variables:{input:e}}).pipe(a(t=>t.data.updateOrganization))}deleteOrganization(e){return this.apollo.mutate({mutation:p,variables:{id:e}}).pipe(a(t=>t.data.deleteOrganization))}getPosterTemplates(e){return this.apollo.query({query:u,variables:{organization_id:e},fetchPolicy:"network-only"}).pipe(a(t=>t.data.getOrgPosterTemplates))}addPosterTemplate(e){return this.apollo.mutate({mutation:c,variables:e}).pipe(a(t=>t.data.addOrgPosterTemplate))}removePosterTemplate(e){return this.apollo.mutate({mutation:O,variables:{id:e}}).pipe(a(t=>t.data.removeOrgPosterTemplate))}updatePosterTemplate(e,t){return this.apollo.mutate({mutation:I,variables:r({id:e},t)}).pipe(a(D=>D.data.updateOrgPosterTemplate))}addImageSet(e){return this.apollo.mutate({mutation:T,variables:e}).pipe(a(t=>t.data.addOrganizationImageSet))}updateImageSet(e){return this.apollo.mutate({mutation:E,variables:e}).pipe(a(t=>t.data.updateOrganizationImageSet))}checkSetDeletion(e){return this.apollo.query({query:z,variables:{set_id:e},fetchPolicy:"network-only"}).pipe(a(t=>t.data.checkSetDeletion))}deleteImageSet(e){return this.apollo.mutate({mutation:A,variables:{id:e}}).pipe(a(t=>t.data.deleteOrganizationImageSet))}restoreImageSet(e){return this.apollo.mutate({mutation:S,variables:{id:e}}).pipe(a(t=>t.data.restoreOrganizationImageSet))}purgeImageSet(e){return this.apollo.mutate({mutation:$,variables:{id:e}}).pipe(a(t=>t.data.purgeOrganizationImageSet))}uploadCandidateSetImage(e){return this.apollo.mutate({mutation:b,variables:e,context:{useMultipart:!0}}).pipe(a(t=>t.data.uploadCandidateSetImage))}static{this.\u0275fac=function(t){return new(t||o)(n(d))}}static{this.\u0275prov=_({token:o,factory:o.\u0275fac,providedIn:"root"})}}return o})();export{v as a};
